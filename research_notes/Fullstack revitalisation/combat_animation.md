# Free character animation for DungeonRaze's combat (as of 1 December 2026)

Research only. Nothing was downloaded into the repo and no pack was downloaded at all. This
continues `research_notes/Multiplayer and engine options/asset_pipeline_blender.md` and does not
repeat it.

## How to read this file

Every claim carries one of these marks.

| Mark | Meaning |
| --- | --- |
| (R) | Read on the source page this session |
| (I) | Read from an image on the source page (the Quaternius and KayKit clip lists are published only as promo images) |
| (S) | Read in a source file (three.js, meshoptimizer, the Rokoko add-on) |
| (N) | Search result snippet only, the page was not opened |
| (repo) | Read in this repo |
| (inf) | My inference |
| (mem) | Recalled from before this session, not read. Treat as unverified |

Library short names used in the tables:

| Short | Library | Price and licence |
| --- | --- | --- |
| UAL1-S | Quaternius Universal Animation Library, Standard | Free, CC0 (R) |
| UAL1-P | The same, Pro tier | 9.99 USD or more, CC0 (R) |
| UAL2-S | Quaternius Universal Animation Library 2, Standard | Free, CC0 (R) |
| UAL2-X | The same, Source tier | 14.99 USD or more, CC0 (R) |
| KK | KayKit Character Animations, Rig_Medium | Free, CC0 (R) |
| MX | Mixamo | Free with an Adobe ID, raw files not redistributable (R) |

What was refused or could not be read is listed in section 9.

## Summary

- **Base library: Quaternius UAL1 plus UAL2, on the Quaternius universal rig, used as the house
  skeleton.** It is the only free set that is CC0, exported at 30 fps, shipped both with and
  without root motion, and already split into hit and recovery clips. Quaternius's CC0 base
  characters and outfits use the same rig, so every class can share one skeleton with no
  retargeting. (R, inf)
- The free tiers alone (45 plus 42 clips) cover locomotion forward, a one-handed sword chain,
  block, shield, roll, slide, a one-handed spell, pistols, throw, hit reactions, guard break,
  knockback and one death. The two paid tiers (about 25 USD in all, still CC0) add what a
  lock-on action game needs: eight-way jog and walk, side dodges, a two-handed spell, the bow,
  drink, kick, more hit reactions and a second death. (I)
- **Gaps with no good free clip:** two-handed weapon chains (greatsword, sledgehammer), dual
  daggers, a real parry, anything paired (executions, the held player), the grapple, and the
  Healer's book. KayKit fills the two-handed and dual-wield gaps in part but on a chibi rig.
  Mixamo fills most of them but its files must stay out of the public repo. (I, R, inf)
- **Nothing free and CC0 is paired.** The game already fakes an execution the standard way
  (snap, face, one strike time, slow motion), so it needs one attacker clip per class and a
  victim reaction, not paired clips. (repo, R)
- Retargeting is avoidable for the base. For the fill-ins, do it offline in headless Blender.
  (inf)

## 1. What the game needs (from the repo)

All of this is (repo): `docs/notes/player.md`, `CLASSES` and `MOVES` in `src/06_game.js`,
`posePlayer` and `poseEnemy` in `src/07_render.js`.

Player states: `free`, `guard`, `attack`, `dodge`, `hit`, `gbreak`, `heal`, `mend`, `execute`,
`blink`, `grapple`, `inspect`, `held`, `dead`.

State lengths the clips must be fitted to:

| State | Length |
| --- | --- |
| `hit` | 0.34 s |
| `gbreak` | 1.0 s |
| `heal` (flask) | 0.9 s, the heal lands at 0.55 s |
| `mend` read | 0.6 s (`HEALER.mendRead`) |
| `execute` | strike at 0.26 s, ends at 0.62 s, 0.9 s of invulnerability |
| `grapple` | 0.3 s |
| `blink` | 0.22 s, or 0.44 s with the stab |
| `dodge` | 0.26 s (Mage, a warp) to 0.46 s, per class |
| `held` | up to 2 s, 5 s for the Warden's seize and the Pale Mother |
| `dead` | 1.6 s before the screen |

Attack moves (`wind` + `act` + `rec`, seconds). The pose names are the `anim` field.

| Class and weapon | Chain | Heavy | Sprint attack |
| --- | --- | --- | --- |
| Assassin, twin daggers | `l1` r 0.45, `l2` l 0.44, `l3` x (both) 0.52, `l4` spin 0.74 | thrust 0.88, lunge 4 m | thrust 0.54 |
| Fighter, greatsword | `g1` gr 0.74, `g2` gl 0.74, `g3` gover 0.97 | spin 1.15 | gover 0.73, lunge 4.2 m |
| Tanker, shield and mace | `t1` r 0.58, `t2` rb 0.58, `t3` over 0.84 | bash 0.70 | bash; tool `trush` bash 0.72, lunge 8 m |
| Healer, mace and book | `h1` r 0.60, `h2` rb 0.60, `h3` over 0.88 | `hslam` 0.80 | over 0.66 |
| Mage, staff | `m1` to `m3` cast 0.44, 0.42, 0.62 | `morb` castup 0.92 | `m1` |
| Ranger, longbow | `r1` to `r3` bow 0.43, 0.41, 0.61 | `rpierce` bow 0.94 (wind 0.5) | `r1` |
| Enforcer, pistols and shotgun | `e1` pistol 0.30, `e2` pistolL 0.30, `e3` pistol2 0.48 | shotgun 0.81 | slide 0.60, lunge 4 m |
| Sapper, sledgehammer | `s1` gr 0.66, `s2` gl 0.70, `s3` gover 0.98 | `sslam` 1.13 with a blast | gover 0.92 |
| Riftwalker, short blade | `v1` r 0.52, `v2` l 0.51, `v3` r 0.57 (throws a shard) | `vsnap` x 0.98 | thrust 0.66, lunge 5 m |

The shortest wind-up is 0.06 s and the longest 0.5 s. The whole attack runs 0.30 to 1.15 s.
These are short next to motion capture, which matters in section 5.

Tools and abilities that need a pose: throwing knife, Blink, Rend (ground wave), Berserk,
shield Rush, Fortress, Nova, Starfall, Leap shot, Volley, Mend, Guardian (sets no pose on the
player), sticky bomb, Grapple, landmine, Cave-in, Rift, Drop.

Enemy states: `idle`, `alert`, `wind`, `act`, `rec`, `hit`, `recoil`, `stagger`, `hold`,
`roar`, `dead`. Of the thirteen types in `EDEF`, the husk and the drowned are built on the
same `makeFigure` body as the player, and the brute, spitter and Warden come from the same
builder (`makeEnemyFig`), so those five can take humanoid clips. The rat, brood mother,
bloater, eel, siren, grabber and crocodile have bodies of their own, as do the grove's types,
and stay code-posed whatever is chosen here (see the earlier notes, section 5).

## 2. The libraries, verified clip by clip

### 2.1 Quaternius Universal Animation Library (UAL1)

- Pages: https://quaternius.itch.io/universal-animation-library and
  https://quaternius.com/packs/universalanimationlibrary.html
- "120+ Animations", CC0, "Free to use in personal, educational and commercial projects". (R)
- Tiers and download sizes on itch: Standard 15 MB, free, "45 completely free animations";
  Pro 41 MB, 9.99 USD or more, "All 120+ animations in FBX and GLB"; Source 46 MB, 14.99 USD
  or more, adds the `.blend`. (R)
- **30 fps.** Changelog v2.1 (4 Feb 2026): "files were accidentally 24fps instead of 30fps".
  (R)
- **Root motion:** "two versions, one with full Root Motion and one with Root Motion disabled".
  The root-motion files carry an `_RM` suffix. v3.0 (16 June 2026) added root motion to all
  locomotion and made the eight-way steps all start on the left foot. (R)
- v2.0 (23 Jan 2026) moved the rig to a "new rig naming scheme (Same as modular outfits / base
  chars)" and "Fixed sword swing elbow twist". (R)
- One Godot store review says the upper chest bends too much in most clips and looks poor on
  other characters. (R, https://store.godotengine.org/asset/quaternius/universal-animation-library/)

Clip list, read from the promo image (I). A star marks clips the image flags as having both a
root-motion and an in-place version.

**Standard (free):** Idle (normal, talking, torch). Walk (normal, formal). Jog forward. Sprint.
Sword (idle, attack\*). Swim (idle, forward). Spell one-handed (idle, enter, exit, shoot).
Sitting (idle, enter, exit, talking). Roll\*. Push. Punch (jab, cross). Pickup from table.
Jump (start, loop, land). Interact. Hit (head, chest). Fixing kneeling. Driving. Dance. Crouch
(idle, forward). Pistol (shoot, reload, idle, aim up, down, neutral). Death 1.

**Pro and Source add:** Backflip. Celebration. Climb ledge\*, climb (up, down, enter, exit,
idle, left\*, right\*). Counter set (not combat: a shop counter). Crawling (idle, enter, exit,
four ways). Idle (look around, rock, paper, scissors, tired). Crouch (enter, exit, all eight
ways). **Dodge left\*, dodge right\*.** **Drink.** Ground sit. **Hit (shoulder left, shoulder
right, stomach).** **Jog (left, right, back, leaning left and right, four diagonals).**
**Kick.** Punch (enter, exit). Pickup kneeling. Push (enter, exit). Sitting idles. **Spell
two-handed (idle, enter, exit, charged shoot).** Sprint (enter, exit). **Sword (attack
standing, enter, exit).** Turn 90 left and right. Crying. **Death 2.**

### 2.2 Quaternius Universal Animation Library 2 (UAL2)

- Pages: https://quaternius.itch.io/universal-animation-library-2 and
  https://quaternius.com/packs/universalanimationlibrary2.html
- "130+ Animations", CC0. Standard 17 MB, free, 42 clips. Source 50 MB, 14.99 USD or more.
  There is no Pro tier. (R)
- "3 and 4 hit combos, split into separate hits with their recoveries, and full combo anims."
  (R)
- Same two exports, with and without root motion. (R)
- v2.2 (28 Sept 2026): "Fixed Sword_Light animations end frames not matching with recoveries"
  and renamed `SwordLight_C_Rec` to `Sword_Light_C_Rec`. So a `Sword_Light` A, B, C chain with
  recoveries exists, though neither promo image lists it. (R)
- Frame rate is not stated for UAL2. UAL1's is 30 and the author and exporter are the same.
  (R, inf)
- The page's counts disagree with each other: "130+" in the features, "110+" on the Source
  image, 42 on the Standard image. The image's text caption also lists a few names the image
  does not (`NINJUMP_SLASH`, `NINJUMP_SPIN`, `NINJUMP_SPIN_REC`, `MELEE_JUMP_LAND`,
  `SWORD_REGULAR_A_COMBOB`). Open the pack to settle it. (R, I)

**Standard (free), from the image (I):** `CHEST_OPEN`, `CLIMBUP_1M`, `CONSUME`, `HARVEST`,
`PLANT_SEED`, `WATERING`, `KNOCKBACK`, `KNOCKBACK_RM`, `IDLE_FOLD_ARMS`, `IDLE_LANTERN`,
`IDLE_NO`, `IDLE_RAIL_CALL`, `IDLE_RAIL`, `IDLE_SHIELD_BREAK`, `IDLE_SHIELD`,
`IDLE_TALKING_PHONE`, `LAYTOIDLE`, `MELEE_HOOK`, `MELEE_HOOK_REC`, `SWORD_BLOCK`,
`NINJAJUMP_IDLE`, `NINJAJUMP_LAND`, `NINJAJUMP_START`, `SHIELD_DASH`, `SHIELD_ONESHOT`,
`SLIDE_START`, `SLIDE_EXIT`, `SLIDE_LOOP`, `OVERHAND_THROW`, `SWORD_DASH`, `SWORD_REGULAR_A`,
`SWORD_REGULAR_B`, `SWORD_REGULAR_C`, `SWORD_REGULAR_A_REC`, `SWORD_REGULAR_B_REC`,
`SWORD_REGULAR_COMBO`, `TREECHOPPING`, `WALK_CARRY`, `YES`, `ZOMBIE_IDLE`, `ZOMBIE_SCRATCH`,
`ZOMBIE_WALK_FWD`.

**Source, from the image (I), the clips that matter here:**

- Combat: `BANDAGE_LOOP`, `BOW_AIM_DOWN`, `BOW_AIM_NEUTRAL`, `BOW_AIM_UP`, `BOW_NOTCH`,
  `BOW_SHOOT`, `BOW_RAPIDSHOOT_LOOP`, `HIT_KNOCKBACK`, `HIT_KNOCKBACK_RM`,
  `LIFTAIR_RM`, `LIFTAIR_IDLE_LOOP`, `LIFTAIR_HIT_L`, `LIFTAIR_HIT_R`, `LIFTAIR_FALL_LOOP`,
  `LIFTAIR_FALL_RM`, `LIFTAIR_FALL_IMPACT`, `MONSTERTRANSFORMATION`, `SHIELD_DASH_RM`,
  `SPRINT_SHIELD_LOOP`, `SWORD_DASH_RM`, `SWORD_GROUNDPOUND_RM`, `SWORD_UPPERCUT_RM`.
- Melee (unarmed): `MELEE_COMBO`, `MELEE_HOOK`, `MELEE_HOOK_REC`, `MELEE_KNEE`,
  `MELEE_KNEE_REC`, `MELEE_UPPERCUT`.
- Locomotion: `WALK_FWD`, `WALK_BWD`, `WALK_L`, `WALK_RT`, the four diagonals, `WALK_CARRY`,
  `TURN180_L_RM`, `TURN180_R_RM`.
- Zombie: `ZOMBIE_BITE`, `ZOMBIE_IDLE`, `ZOMBIE_SCRATCH`, `ZOMBIE_SPAWN`, and walk and run in
  eight directions each.
- Parkour: `KIPUP`, `SLIDE_*`, `NINJAJUMP_*`, `DOUBLEJUMP`, `JOGTOFLIP`, wall runs, vaults.
- Also `MINING`, `IDLETOLAY`, `LAYTOIDLE`, `SURPRISE`.

### 2.3 KayKit Character Animations

- Page: https://kaylousberg.itch.io/kaykit-character-animations (updated late November 2026)
- "161 Humanoid animations", CC0, "Free for personal and commercial use, no attribution
  required". The author asks that unmodified copies are not resold. FBX and glTF. Free
  download 14 MB. The 14.99 USD tier only adds `.blend` sources. (R)
- Two rigs, `Rig_Medium` (100+ clips) and `Rig_Large` (23 clips). (R, I)
- "they might not look good on other characters". (R) The characters are chibi: large heads
  and hands, short limbs. (I)
- Frame rate, root motion and bone names are not stated. (R)

**Rig_Medium, from the image (I):**

- Movement: `RUNNING_A`, `RUNNING_B`, `WALKING_A`, `_B`, `_C`, `JUMP_*`, `CRAWLING`,
  `CROUCHING`, `SNEAKING`, **`DODGE_BACKWARD`, `DODGE_FORWARD`, `DODGE_LEFT`, `DODGE_RIGHT`**,
  `RUNNING_HOLDINGBOW`, `RUNNING_HOLDINGRIFLE`, `RUNNING_STRAFE_LEFT`, `_RIGHT`,
  `WALKING_BACKWARDS`.
- Melee: `MELEE_BLOCK`, `MELEE_BLOCK_ATTACK`, `MELEE_BLOCK_HIT`, `MELEE_BLOCKING`,
  `MELEE_1H_ATTACK_CHOP`, `_JUMP_CHOP`, `_SLICE_DIAGONAL`, `_SLICE_HORIZONTAL`, `_STAB`,
  **`MELEE_2H_ATTACK_CHOP`, `_SLICE`, `_SPIN`, `_SPINNING`, `_STAB`, `MELEE_2H_IDLE`**,
  **`MELEE_DUALWIELD_ATTACK_CHOP`, `_SLICE`, `_STAB`**, `MELEE_UNARMED_IDLE`,
  `MELEE_UNARMED_ATTACK_PUNCH_A`, `MELEE_UNARMED_ATTACK_KICK`.
- Ranged: `RANGED_1H_AIMING`, `_RELOAD`, `_SHOOT`, `_SHOOTING`, the same four for `RANGED_2H`,
  `RANGED_BOW_AIMING_IDLE`, `_DRAW`, `_DRAW_UP`, `_IDLE`, `_RELEASE`, `_RELEASE_UP`,
  `RANGED_MAGIC_RAISE`, `_SHOOT`, `_SUMMON`, `_SPELLCASTING`, `_SPELLCASTING_LONG`.
- General: `IDLE_A`, `IDLE_B`, `HIT_A`, `HIT_B`, `DEATH_A`, `DEATH_A_POSE`, `DEATH_B`,
  `DEATH_B_POSE`, `INTERACT`, `PICKUP`, `THROW`, `USE_ITEM`, `SPAWN_AIR`, `SPAWN_GROUND`.
- Special: a skeleton set (`SKELETONS_AWAKEN_FLOOR`, `_IDLE`, `_TAUNT`, `_DEATH`,
  `_DEATH_RESURRECT`, `_SPAWN_GROUND`, `_WALKING`).
- Simulation: `LIE_DOWN`, `LIE_IDLE`, `LIE_STANDUP`, sitting, cheering.
- A Tool set (digging, lockpicking, fishing, hammering, working, pickaxing) is named in the
  page text but not on the image. (R)

### 2.4 Mixamo

- Licence, from Adobe's community FAQ thread: "for unlimited commercial or non commercial
  use", "with no licensing or royalty fees"; "really the only thing you can't do is distribute
  the raw character and animation files"; "You may not distribute the files to customers or
  non-team members"; and its content may not be used for "training machine-learning models".
  (R, https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/m-p/13234775)
- **Usable, but the raw files must stay out of this public repo.** The repo publishes through
  GitHub Pages, so a committed Mixamo FBX or GLB is distribution to non-team members. Baked
  into the built page it is the ordinary use. (R, inf)
- **The catalogue could not be read.** It sits behind an Adobe sign-in and no public page
  lists the clips. Two searches for a list found none. Everything below about its contents is
  (mem).
- (mem) Packs include a Sword and Shield pack, a Great Sword pack, a Longbow pack, a Magic
  pack and a Melee Axe pack, each a few dozen clips with idles, strafes, slashes, blocks,
  impacts, a power-up, a casting clip and a death. Single clips include overhead and
  horizontal melee attacks, a stab, standing dodges, throws, drinking and kneeling. Export is
  FBX at 24, 30 or 60 fps on the `mixamorig` skeleton, with an "In Place" tick box on
  locomotion clips. Attacks are single unsplit motion-capture takes, commonly 1.5 to 3 s.
- A forum poster describes "matched pair fighting motions" taken from the Mixamo library, so
  it holds some paired clips. (N, the thread returned 404 when opened)
- Adobe has it in maintenance. (earlier notes)

### 2.5 The rest, each with a verdict

| Source | What it holds | Licence | Verdict |
| --- | --- | --- | --- |
| Mesh2Motion, https://github.com/Mesh2Motion/mesh2motion-app | A web tool: import a GLB or FBX mesh, fit its skeleton, export GLB with chosen clips. Code MIT, art CC0. (R) Its human clips come from Quaternius. (R, gamefromscratch.com) | MIT and CC0 | No new clips. Useful as a free way to skin a custom mesh to the same skeleton family (inf). Whether it matches UAL's post-January naming is not stated |
| Rokoko "13 free fight animations", https://www.rokoko.com/resources/rokoko-mocap-13-free-fight-animations | 13 unarmed fight takes, FBX, Mixamo skeleton, 30 fps, with fingers (R) | "any animation, VFX, game... from passion project to commercial use" (R). No redistribution wording | Usable. Needs a sign-up form with name and email, so the owner must fetch it. Keep raw files out of the repo until the terms are read |
| Rokoko "10 free fight and weapon animations" and "10 free motion assets from Eric Jacobus" | 10 clips each, "weapon and fight" and "action motions and fight sequences". No clip names, format or licence text on the pages (R) | Not stated on the page | Same form. Unknown content. Solo takes, not paired (inf) |
| Rokoko "263 assets" | 263 clips, no list on the page (R) | "including for commercial use" (R) | Same form. Mostly everyday motion (inf) |
| Anderson Rohr monthly packs, https://andersonrohr.gumroad.com | 134 moves by September 2026 (N). 60 fps FBX on the iClone, Unreal and Rokoko skeletons (N). Themes: everyday actions, crowds, soccer, fitness, Halloween (R, 80.lv) | Personal and commercial use (R) | No combat. Skip |
| MoCap Online free packs, https://mocaponline.com/pages/free-animations | A sampler, and a free sword pack: "attacks, combos, and defensive moves" with a Soulslike add-on, 55 MB, FBX, Unity, UE4, iClone, BIP, Blender (R). No clip list | Standard License: "Distribution is allowed only as binary-only", must not be extractable "without use of reverse engineering techniques", under 1 million users and 1 million USD, AI use needs written permission (R) | **Usable but raw files stay out of the public repo.** The not-extractable clause is awkward for a web page. Motion capture, so long takes |
| Kevin Iglesias, Human Melee Animations FREE, https://kevdev.itch.io/human-melee-animatons-free | 94 files: idle, run in 8 directions and strafe in 6 (each in place and with root motion), a combat idle per weapon style, one each of damage, death, right-hand, left-hand, two-handed, polearm and shield attack. FBX and Blender files (R) | No licence text on the free page (R). The paid pack is a "Single Entity license" (R) | Treat as raw files out of the repo. The paid pack (23 USD) has what the CC0 sets lack: "Parry with each weapon", 4 two-handed attacks, 2 dual-wield attacks, a stun, 6 deaths (R) |
| RancidMilk, CMU data as game clips, https://rancidmilk.itch.io/free-character-animations | Over 2,000 CMU motion-capture clips retargeted with Auto-Rig Pro onto a Quaternius CC0 character. FBX and glTF. Root motion, not in place, no fingers. 441 to 958 MB (R) | Free to use, change and redistribute, not to be sold. CMU: "You may include this data in commercially-sold products" but "you may not resell this data directly" (R, quoted on that page) | Commercial use allowed. Raw studio takes of everyday and sport motion, not game-ready attacks. Useful as proof that batch retargeting onto a Quaternius body works |
| 100STYLE, https://www.ianxmason.com/100style | 100 locomotion styles, BVH, 60 fps, 28 bones, over 4 million frames (R) | CC BY 4.0, credit asked (R) | Commercial use allowed with credit. Locomotion only. A source for an odd enemy gait, no more |
| ActorCore "Free Fight" | 71 punches, kicks and dodges (R). "Free Fight" is the style's name: the pack is sold in the store (R, Reallusion forum) | Games need a request for a "FREE Mass Distribution License" (R, staff post from 2022) | Not free of charge. Excluded |

**Excluded as non-commercial:**

- Bandai Namco Research Motion Dataset: CC BY-NC 4.0. (R,
  https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset) A pity, as it
  holds fighting content.
- Ubisoft LaFAN1: CC BY-NC-ND 4.0. (N)
- DeepMotion's free tier and Tripo's free plan: non-commercial. (earlier notes)
- A Hugging Face copy of 2,453 Mixamo clips exists behind a contact form. (N) It is a
  redistribution Adobe's terms forbid. Do not use it.

**Engine-locked, so excluded:** Epic's own sample content (Paragon, the Game Animation Sample)
is Unreal-only. (earlier notes)

## 3. Coverage table

Each row is a move the game has. "Best free clips" lists the closest clips in order of
preference. Fit is one of: **good** (a clip made for this), **partial** (a near clip that
needs layering, mirroring or a prop fix), **GAP** (nothing free and CC0 fits).

All clip names are (I) from sections 2.1 to 2.3. All "fit" judgements are (inf): no clip was
watched, only its name read. Mixamo suggestions are (mem).

Pages: UAL1 https://quaternius.itch.io/universal-animation-library, UAL2
https://quaternius.itch.io/universal-animation-library-2, KK
https://kaylousberg.itch.io/kaykit-character-animations, MX https://www.mixamo.com.

### 3.1 Shared by every class

| Move | Best free clips | Fit |
| --- | --- | --- |
| Idle | UAL1-S Idle normal; Sword idle for armed classes | good |
| Walk, run forward | UAL1-S Walk, Jog forward | good |
| Sprint | UAL1-S Sprint; UAL1-P Sprint enter and exit | good |
| Moving while locked on (eight ways) | UAL1-P Jog left, right, back and diagonals; UAL2-X Walk eight ways. Free only: KK `RUNNING_STRAFE_LEFT`, `_RIGHT`, `WALKING_BACKWARDS` | good with the paid tiers, partial free |
| Dodge | UAL1-S Roll (in place and `_RM`); UAL1-P Dodge left, right; KK `DODGE_` four ways | good. No free CC0 back-step or forward dash on the Quaternius rig: use Roll, or retarget KK's |
| Mage's warp dodge | None needed: the figure vanishes. A one-frame crouch out of UAL1 Spell enter | good |
| Guard, held | UAL2-S `SWORD_BLOCK`; KK `MELEE_BLOCK` then `MELEE_BLOCKING` | good |
| A blocked hit | KK `MELEE_BLOCK_HIT`; else an additive flinch from UAL1 Hit chest | partial on the Quaternius rig |
| **Parry** | No clip is named a parry in any CC0 set. Fake: the first frames of `SWORD_BLOCK` played fast, with a flash, then the counter | **GAP**, fakeable. Paid: Kevin Iglesias, "Parry with each weapon" |
| Guard break (1.0 s) | UAL2-S `IDLE_SHIELD_BREAK` | good |
| Hit flinch (0.34 s) | UAL1-S Hit head, chest; UAL1-P shoulder left, right, stomach; KK `HIT_A`, `_B` | good, and directional with Pro |
| Knocked back | UAL2-S `KNOCKBACK` | good |
| Flask (0.9 s) | UAL2-S `CONSUME`; UAL1-P Drink; KK `USE_ITEM` | good |
| **Held by an enemy** | Nothing. Nearest: UAL2-X `LIFTAIR_IDLE_LOOP` (hanging in the air) with code-driven struggle | **GAP** |
| Death | UAL1-S Death 1; UAL1-P Death 2; KK `DEATH_A`, `_B` | good, only two |
| Plaque close-up | UAL1-S Interact | good |
| Wading, rooted feet | No clip: lower-body layer slowed or frozen, upper body free (section 6) | good by layering |
| **Execution** | No paired clip. One attacker clip per class, see section 4 | **GAP** as paired, good as faked |

### 3.2 By weapon

| Move | Best free clips | Fit |
| --- | --- | --- |
| **Dagger chain** (Assassin `l1`, `l2`): right then left | UAL2-S `SWORD_REGULAR_A`, then the same clip mirrored for the left hand; UAL2 `Sword_Light` A, B if present | partial: one-handed sword swings stand in for a dagger, and the left hand needs an offline mirror |
| Dagger cross-cut (`l3`, both blades) | KK `MELEE_DUALWIELD_ATTACK_SLICE`, `_CHOP` | partial: chibi rig, needs retargeting. **GAP** on the Quaternius rig |
| Dagger spin (`l4`) | KK `MELEE_2H_ATTACK_SPIN`; UAL2 `NINJUMP_SPIN` | partial |
| Dagger lunge (heavy, sprint attack, Blink's stab) | UAL2-S `SWORD_DASH`; KK `MELEE_DUALWIELD_ATTACK_STAB`, `MELEE_1H_ATTACK_STAB` | good |
| **Sword, one-handed** (Riftwalker `v1`, `v2`) | UAL2-S `SWORD_REGULAR_A`, `_B`, `_C` with `_A_REC`, `_B_REC`; UAL1-S Sword attack | good. This is the best-served weapon |
| Riftwalker heavy (`vsnap`, both arms close) | KK `RANGED_MAGIC_SHOOT`; UAL1-P Spell two-handed charged shoot | partial |
| Riftwalker dash (`vstep`) | UAL2-S `SWORD_DASH` | good |
| **Greatsword sweeps** (Fighter `g1`, `g2`) | KK `MELEE_2H_ATTACK_SLICE` and its mirror; UAL2-S `TREECHOPPING` (a two-handed side swing, a work loop) | partial: KK needs retargeting, and two-handed grips break when arm lengths differ. **GAP** on the Quaternius rig. MX has a Great Sword pack (mem) |
| Greatsword overhead (`g3`, `gdash`) | KK `MELEE_2H_ATTACK_CHOP`; UAL2-X `SWORD_GROUNDPOUND_RM` (one-handed), `MINING` | partial |
| Greatsword spin (heavy) | KK `MELEE_2H_ATTACK_SPIN`, `_SPINNING` | partial |
| **Sledgehammer** (Sapper `s1` to `s3`) | As the greatsword rows; KK Tool set "hammering" and "pickaxing"; UAL2 `TREECHOPPING`, `MINING` | partial, same gap |
| Hammer slam with a blast (`sslam`) | UAL2-X `SWORD_GROUNDPOUND_RM`; KK `MELEE_2H_ATTACK_CHOP`, `MELEE_1H_ATTACK_JUMP_CHOP` | partial |
| **Mace blows** (Tanker `t1` to `t3`, Healer `h1` to `h3`): right, backhand, overhead | UAL2-S `SWORD_REGULAR_A`, `_B`, `_C`; KK `MELEE_1H_ATTACK_SLICE_HORIZONTAL`, `_SLICE_DIAGONAL`, `_CHOP` | good: a mace swings as a one-handed sword does, played a little slower |
| **Shield** idle and guard | UAL2-S `IDLE_SHIELD`, `SWORD_BLOCK` | good |
| Shield bash (`tbash`) | UAL2-S `SHIELD_ONESHOT`; KK `MELEE_BLOCK_ATTACK` | good |
| Shield rush (`trush`, 8 m) | UAL2-S `SHIELD_DASH`; UAL2-X `SPRINT_SHIELD_LOOP` | good |
| **Staff and casting**: bolt (`m1` to `m3`) | UAL1-S Spell one-handed enter, shoot, exit; KK `RANGED_MAGIC_SHOOT` | good for the cast. No clip holds a staff: it rides in the off hand as a prop |
| Charged orb (`morb`, wind 0.42 s) | UAL1-P Spell two-handed enter, idle, charged shoot; KK `RANGED_MAGIC_RAISE` | good with Pro |
| **Bow**: quick shots (`r1` to `r3`) | KK `RANGED_BOW_DRAW`, `_RELEASE` (free); UAL2-X `BOW_NOTCH`, `BOW_SHOOT`, `BOW_RAPIDSHOOT_LOOP` | good with UAL2 Source. Free only on the chibi rig |
| Drawn piercing shot (`rpierce`, wind 0.5 s) | UAL2-X `BOW_NOTCH`, `BOW_AIM_NEUTRAL`, `BOW_SHOOT`; KK `RANGED_BOW_DRAW`, `_AIMING_IDLE`, `_RELEASE` | good: draw, hold and release map onto wind, act and rec |
| Aiming up and down | UAL2-X `BOW_AIM_UP`, `_DOWN`; UAL1-S Pistol aim up, down | good, as additive or blended poses |
| **Mace and book** idle | UAL2-S `IDLE_LANTERN` (an object held up in one hand) as the base for the book arm | partial |
| Book slam (`hslam`) | UAL2-S `SHIELD_ONESHOT`; KK `MELEE_BLOCK_ATTACK` | partial: an off-hand shove, the book's rise is code |
| **Pistols** (`e1` to `e3`) | UAL1-S Pistol shoot, idle, reload; mirrored for the left gun | good |
| Shotgun (heavy) | KK `RANGED_2H_SHOOT`, `_AIMING`, `_RELOAD` | partial: chibi rig. **GAP** on the Quaternius rig, no long-gun clip |
| Slide shot (`eslide`) | UAL2-S `SLIDE_START`, `_LOOP`, `_EXIT` with Pistol shoot on the upper body | good |
| **Thrown things**: knife, sticky bomb, shard | UAL2-S `OVERHAND_THROW`; KK `THROW` | good |
| **Placing a landmine** | UAL2-S `PLANT_SEED`; UAL1-S Fixing kneeling; UAL1-P Pickup kneeling | good |

### 3.3 Class tools and abilities

| Move | Best free clips | Fit |
| --- | --- | --- |
| Blink (Assassin) | No travel clip needed. The stab is `SWORD_DASH` or KK `_STAB` | good |
| Rend, ground wave (Fighter) | UAL2-X `SWORD_GROUNDPOUND_RM`, `SWORD_UPPERCUT_RM` | partial |
| Berserk, Fortress (buffs) | UAL2-X `MONSTERTRANSFORMATION`; KK `SKELETONS_TAUNT`, `CHEERING`; UAL1-P Celebration | partial. A short roar or brace, or no pose at all |
| Nova (Mage) | KK `RANGED_MAGIC_RAISE`; UAL1-P Spell two-handed charged shoot | partial |
| Starfall (Mage) | KK `RANGED_MAGIC_SUMMON`, `_SPELLCASTING_LONG` | good on the chibi rig, partial otherwise |
| Leap shot (Ranger): spring back and fire | UAL1-P Backflip or KK `DODGE_BACKWARD`, with the bow release on the upper body | partial |
| Volley (Ranger) | UAL2-X `BOW_RAPIDSHOOT_LOOP`; KK `RANGED_BOW_RELEASE_UP` | good |
| Mend (Healer, 0.6 s read) | UAL1-S Spell one-handed enter and idle; KK `RANGED_MAGIC_SPELLCASTING` | partial: no reading-a-book clip |
| Guardian (Healer) | The game sets no pose for it | not needed |
| **Grapple (Enforcer)** | Nothing. Pistol aim pose with the pull in code | **GAP** |
| Cave-in (Sapper) | KK `RANGED_MAGIC_RAISE`; a hammer ground strike | partial |
| Rift, Drop (Riftwalker) | UAL1-S Spell one-handed shoot | partial |

### 3.4 Upright enemies

| State | Best free clips | Fit |
| --- | --- | --- |
| Idle, alert, shamble | UAL2-S `ZOMBIE_IDLE`, `ZOMBIE_WALK_FWD`; UAL2-X zombie walk and run in eight directions; KK skeleton set | good: these suit cave husks |
| Attack | UAL2-S `ZOMBIE_SCRATCH`, `MELEE_HOOK`; UAL2-X `ZOMBIE_BITE`, `MELEE_KNEE`, `MELEE_UPPERCUT` | good |
| Hit, recoil, stagger | UAL1 hits; UAL2-S `KNOCKBACK`, `IDLE_SHIELD_BREAK` | good |
| Launched or knocked down | UAL2-X `LIFTAIR_*`, `LIFTAIR_FALL_IMPACT`, `KIPUP`; UAL2-S `LAYTOIDLE` | good |
| Roar | UAL2-X `MONSTERTRANSFORMATION`; KK `SKELETONS_TAUNT` | partial |
| Rising from the ground | UAL2-X `ZOMBIE_SPAWN`; KK `SPAWN_GROUND`, `SKELETONS_AWAKEN_FLOOR` | good |
| Holding the player | UAL2-X `ZOMBIE_BITE` | partial |
| The Warden's slams and seize | No boss set anywhere free | GAP: keep code poses or build from the two-handed clips |

## 4. Executions and paired animations

### What exists free

- **No CC0 library read holds a paired clip.** Neither UAL list nor the KayKit list has an
  attacker-and-victim pair. (I)
- UAL2-X has the victim's half of several things as loose clips: the `LIFTAIR_*` set (launched,
  hanging, struck in the air, falling, landing), `HIT_KNOCKBACK`, `IDLE_SHIELD_BREAK`,
  `LAYTOIDLE`, `KIPUP`. (I)
- Mixamo is said to hold matched fighting pairs. (N, unverified, see 2.4)
- Rokoko's free fight packs are one performer in a suit. (R, inf)
- Paired finishers are sold: Fab listings with 22 clips (11 attacker, 11 victim) and 12 clips
  on the Unreal mannequin (N), and the GreatSword Animset's 8 executions (earlier notes). All
  are raw-files-out-of-the-repo licences.

### How games do it, and what paired clips cost

- A paired animation is "when both a player and enemy are involved in the same animation",
  with "neither being allowed to move independently while this is going on". The Batman
  Arkham games, Assassin's Creed before Origins, Dark Souls backstabs and ripostes and Doom's
  glory kills use them. (R, https://critpoints.net/2020/03/24/what-the-fuck-is-paired-animation/)
- Their costs: "Snapping in general can be problematic, because it erases specific
  circumstances", and they "don't let you hit multiple enemies with large weapon". Each
  attacker and victim body shape needs its own pair. (R, same article)
- Dark Souls has "a LOT of weapons" and "only a handful of riposte animations", so stabs
  visibly mismatch the weapon. (N)

### Faking it with unpaired clips

1. **Snap, then play two clips on one clock.** One developer "teleported the AI character to
   the exact position and rotation needed before playing its counterpart animation". (N)
   **The game already does this.** `startExecute` picks a spot `e.r + 1.0` m from the enemy,
   the `execute` state damps the player onto it at rate 22 and turns them to face, the strike
   lands at 0.26 s with slow motion, a flash and a shake, and the enemy's stagger is held at
   least 1 s more. (repo)
2. **Warp the approach instead of teleporting.** Unreal calls it motion warping: "dynamically
   adjust a character's root motion to align to targets" inside a marked window of the clip.
   (R, https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine)
   The game's damp is a plain form of the same idea. (inf)
3. **Use a swing and a generic reaction.** The critpoints article contrasts paired clips with
   "a sword swing and generic hitstun". It reports that Assassin's Creed Origins moved to
   hitboxes, and a comment there says God of War (2018) does not use paired animation and
   leans on inverse kinematics and soft lock. (R for the article, second-hand for the games)
4. **Hide the seam.** Hit-stop at the contact frame, a camera push, the flash and slow motion
   the game already has, sparks at the contact point, and an IK reach of the weapon hand to
   the victim's chest on the strike frame. (inf)

### What this means here

- Seven of the thirteen types in `EDEF` are not humanoid, nor are the grove's, so a paired
  clip could never cover the roster. One attacker clip per class plus a victim reaction per body is the only general
  design. (repo, inf)
- The victim's half is: the existing stagger pose, then on the strike a death clip (upright
  enemies) or the code-posed death (the rest).
- Attacker clips, class-flavoured and generic, all (inf) from clip names:

| Class | Attacker clip for the execution |
| --- | --- |
| Assassin | KK `MELEE_DUALWIELD_ATTACK_STAB`, else `SWORD_DASH` |
| Fighter | KK `MELEE_2H_ATTACK_STAB`, else `SWORD_GROUNDPOUND_RM` |
| Tanker | `SHIELD_ONESHOT` into `SWORD_REGULAR_C` |
| Mage | Spell two-handed charged shoot at arm's length |
| Ranger | `BOW_SHOOT` at point-blank |
| Healer | `SWORD_REGULAR_C` overhead |
| Enforcer | KK `RANGED_2H_AIMING` then `_SHOOT`. It is a sniper shot from 4.5 m, so it is unpaired by design (repo) |
| Sapper | `PLANT_SEED` or Interact, then UAL1-P Kick. The code already "jams a charge in and kicks" (repo) |
| Riftwalker | Spell one-handed shoot |

- Each clip's contact frame is warped to 0.26 s and the rest to end by 0.62 s (section 5).

## 5. How the clips are cut, and fitting them to the simulation

| Library | Split into phases? | In place or root motion | Frame rate | Lengths |
| --- | --- | --- | --- | --- |
| UAL1 | Enter, loop, shoot and exit clips for spells, sword stance, sprint, punch, crouch (I). Attacks are one clip | Both, as two exports. `_RM` marks root motion (R) | 30 fps (R) | Not stated |
| UAL2 | **Hit and recovery are separate clips** (`SWORD_REGULAR_A` and `_A_REC`), and a full-combo clip too (R, I). Wind-up and strike are one clip | Both (R) | Not stated, likely 30 (inf) | Not stated |
| KayKit | One clip per attack. Block is enter, loop, hit. Bow is draw, aim, release (I) | Not stated (R) | Not stated (R) | Not stated |
| Mixamo | One take per move | In-place option on locomotion (mem) | 24, 30 or 60 at export (mem) | 1.5 to 3 s for attacks (mem) |
| Rokoko 13 fight | One take per move | Not stated | 30 fps (R) | Not stated |
| MoCap Online, CMU | One take per move | CMU set: root motion only (R) | Not stated on the pages read | Long takes (inf) |

No library states clip lengths. **The first job after downloading is a script that prints each
clip's name, duration, frame count and bone list.** (inf)

### Fitting, since the simulation's numbers win

All of this is (inf), built on the facts above.

- **Use the in-place exports.** The game moves the body in code (`lunge`, the dodge, the wade
  factor). Root motion would hand movement to the clip and break the wade and root rules.
- **Strip leftover hip travel.** In-place attack clips often still slide the hips forward over
  the feet. Keep the hips' height track and zero or scale their ground-plane track.
  three.js's retarget has a `hipInfluence` option for exactly this. (S)
- **Mark three times on every attack clip** in a small table beside `MOVES`: the contact
  frame, and where the strike's follow-through ends. Then map the simulation's phase to clip
  time piece by piece:
  - `wind` plays clip time 0 to just before contact,
  - `act` plays across the contact frame,
  - `rec` plays the rest, or UAL2's separate `_REC` clip.
- **A chained hit skips the recovery clip.** UAL2 is cut for this: from the end of hit A, blend
  straight into hit B. v2.2 fixed the end frames to match. (R)
- **Cap the stretch in a test.** A build-time check that fails when any phase plays a clip at
  more than about 2 times or less than 0.5 times its authored speed catches a bad pairing
  early. The 0.06 s wind-ups (`trush`) cannot show an anticipation at all: start those clips
  at the contact pose.
- **Hand-keyed clips suit these timings better than motion capture.** The game's attacks run
  0.30 to 1.15 s (repo). Mixamo's and MoCap Online's takes are human-speed and would be played
  at 2 to 4 times speed, which reads as a blur.
- **Mirroring** (left-hand dagger, left pistol) is an offline step: swap each `.L` and `.R`
  track pair and reflect the rotations across the body's side-to-side axis.

## 6. Running clips in the browser

The game has its own renderer, and the host copy (`src/01` to `06`) must load in Node with no
drawing code. Animation is drawing only, so it belongs in `07` on and must take the
simulation's state and time as input, never drive them. (repo) Each technique is given for
three.js's `AnimationMixer` and by hand.

### Driving clip time from the simulation

- three.js: `AnimationAction.time` is a plain settable property, `AnimationMixer.setTime(t)`
  "Sets the global mixer to a specific time", and `mixer.update(0)` re-evaluates. (S,
  `src/animation/AnimationAction.js`, `AnimationMixer.js`) So the simulation's phase can set
  the time each frame, which keeps `DF.sim`'s fixed steps deterministic. (inf)
- By hand: sample each joint's track at time `t` (find the two keys, interpolate the
  quaternion), which is a few dozen lines. (inf)

### Time-warping a clip to a state's length

- `setDuration(d)` sets `timeScale = clip.duration / d`. `setEffectiveTimeScale(s)` sets it
  outright. `warp(startScale, endScale, duration)` ramps it. (S)
- Those scale a whole clip evenly. For wind, act and rec at different rates either cut the clip
  with `AnimationUtils.subclip(clip, name, startFrame, endFrame, fps)` (S) and give each piece
  its own `setDuration`, or set `action.time` by hand from the piecewise map in section 5.
  (inf)

### Crossfades

- `crossFadeTo(action, duration, warp)`, `crossFadeFrom`, `fadeIn`, `fadeOut`. With `warp`
  true the two clips' time scales are also blended, which keeps walk and run feet in step. (S)
- By hand: sample both clips, blend each joint with a normalised lerp of the quaternions, and
  ramp the weight over the fade. (inf)
- Fades here must be short: 0.05 to 0.1 s into an attack whose wind-up is 0.08 to 0.3 s,
  0.15 to 0.2 s back to locomotion. (inf)
- An alternative used in large games is inertial blending: switch clips at once and decay the
  pose difference, which costs one clip sample instead of two. (mem)

### Upper and lower body layers

- **three.js has no bone mask.** The words "mask" and "Mask" do not occur in
  `AnimationMixer.js` or `AnimationAction.js`. (S) A forum question asking for Unreal's
  layered blend per bone has no built-in answer. (R,
  https://discourse.threejs.org/t/how-to-implement-bone-specific-animation-weighting-in-three-js/65329)
- The workaround is to build layer clips by filtering tracks by bone name: an upper-body clip
  keeps only the spine, arms and head tracks, a lower-body clip the hips and legs. A clip
  without a track for a bone leaves that bone to the others. (N, inf)
- By hand it is a per-joint weight array in the blend, which is simpler than the workaround.
  (inf)
- The game needs it for: guard, flask and ranged swings while walking, a slide with a pistol
  shot, rooted feet with a free upper body, and wading. (repo, inf)
- Blend the spine across two or three joints instead of cutting at the hips, or the torso
  snaps. (inf)

### Additive hit reactions

- `AnimationUtils.makeClipAdditive(clip, referenceFrame, referenceClip, fps)` rewrites a clip
  as offsets from a reference pose. An action in `AdditiveAnimationBlendMode` is then summed
  on top with `setEffectiveWeight`. (S) The official example
  `webgl_animation_skinning_additive_blending.html` does this with head shakes and poses over
  walk and run. (S)
- By hand: store `inverse(reference) * pose` per joint and multiply it on, scaled by a
  weight. (inf)
- The game needs it for the Fighter's armour (a swing that a hit never interrupts still
  flinches), damage-over-time ticks, a block's chip, and light hits on enemies. (repo, inf)

### Events

- The simulation owns hit timing, so clip events are not needed. Footstep sounds can read the
  locomotion phase. (inf)

### By hand or three.js

Given the game's renderer and its single-page, no-dependency rule (repo), a hand-written
sampler and blender is small: sample, blend with a per-joint mask, add, and write skinning
matrices. The costly part is not the mixer but GPU skinning in the game's own shaders, which is
outside this note. (inf)

## 7. File size

Nothing was measured: no pack was downloaded, and a search for a measured before-and-after
figure for skeletal clips found none. (N) What was read:

- gltfpack resamples animation at 30 Hz by default (`-af`), quantises rotations to 12 bits
  (`-ar`), translations and scale to 16 bits (`-at`, `-as`), and drops constant tracks unless
  `-ac` is passed. `-c`, `-cc` and `-cz` add meshopt compression at rising ratios, and the
  output is meant to be gzipped as well. (S, `gltf/gltfpack.cpp` and `gltf/README.md` in
  https://github.com/zeux/meshoptimizer)
- three.js reads the result with `GLTFLoader.setMeshoptDecoder`. (S, the same README)
- Draco does not compress animation. (earlier notes)
- glTF Transform's `resample` "losslessly removes duplicate keyframes". (earlier notes)
- As published, with FBX and GLB for three engines inside: UAL1 Standard is 15 MB for 45
  clips, the full set 41 MB, UAL2 Standard 17 MB, KayKit 14 MB for 161 clips in two formats.
  (R)

An estimate, all (inf):

- A rotation key is four 32-bit floats, 16 bytes. At 30 Hz that is 480 bytes a second for each
  joint.
- Take 100 clips averaging 1.5 s, so 150 s of animation.
- With about 52 joints (the rig has three bones for each finger, seen in the Source
  screenshot (I)): 52 × 480 × 150 is about 3.7 MB of rotations. An exporter that also writes
  position and scale for every joint makes it about 9 MB.
- gltfpack drops the constant position and scale tracks and stores rotations in 8 bytes: about
  1.9 MB. Meshopt and gzip on smooth curves commonly give another 2 to 4 times: **roughly 0.5
  to 1 MB for the library.**
- With finger bones replaced by one hand pose for each grip (about 22 joints): **roughly 0.2
  to 0.4 MB.**
- Inlined in the single HTML page as base64 it grows by a third. The built page on this
  machine is 1.97 MB (repo, `dist/index.html` of 30 November), so the library would add
  between a sixth and two thirds.
- A hand-made format (quaternions as three 16-bit values, 6 bytes a key, 22 joints) is about
  0.6 MB raw for the same 150 s and near 0.3 MB gzipped.

Measure this first with the free tiers before deciding on fingers.

## 8. Rigs and retargeting

### The three rigs

| Rig | What is known |
| --- | --- |
| Quaternius universal rig | One rig for UAL1, UAL2, the Universal Base Characters (six bodies, about 13k triangles, CC0) and the modular outfits, on one naming scheme since January 2026 (R). Realistic proportions, finger bones (I). "Compatible with other common rigs (Mixamo for example)" means engines' retargeters can map it (R). **Its bone names are not published on any page read.** The control rig in the Source screenshot uses Rigify-style names (`upper_arm_fk.L`, `f_index.01.L`) (I) |
| KayKit `Rig_Medium`, `Rig_Large` | Chibi proportions (I). Bone names not stated (R). Built for KayKit's own characters (R) |
| Mixamo | `mixamorig` prefix (`mixamorigHips`, `mixamorigLeftArm`), seen in three.js's retargeting example (S). 65 joints with fingers, T-pose (mem) |

### How hard

All (inf) unless marked.

| From, to | Difficulty | Why |
| --- | --- | --- |
| UAL to any Quaternius body | None | Same skeleton. This is the reason to choose it |
| Mixamo to Quaternius | Moderate | Both realistic and both standard humanoid chains. Names, rest pose and bone axes differ. A bone map made once, then batch. Check feet and two-handed grips per clip |
| KayKit to Quaternius | Hard to make look right | Rotations transfer, but short chibi arms mean hands miss the weapon and each other. KayKit warns of this (R). One-handed clips survive, two-handed ones need the off hand pinned by IK |
| Any two-handed clip across rigs | Needs IK | A two-handed grip breaks whenever arm proportions differ. Pin the off hand to the weapon at run time or bake it offline |

### Tools

| Tool | Licence and state | Headless? |
| --- | --- | --- |
| Rokoko Studio Live for Blender, https://github.com/Rokoko/rokoko-studio-live-blender | LGPL-3.0 in `LICENSE.md` (S). Blender 2.80 and up (R). "Build Bone List", then "Retarget Animation", both armatures in the same pose (R) | Likely. The operators are `rsl.build_bone_list` and `rsl.retarget_animation`, driven by scene properties (`rsl_retargeting_bone_list`, `rsl_retargeting_auto_scaling`, `rsl_retargeting_use_pose`), and `operators/retargeting.py` calls only object-mode operators (S). Not run |
| Auto-Rig Pro Remap | 50 USD (earlier notes). RancidMilk used it to put over 2,000 clips on a Quaternius body (R) | Scriptable in Blender (inf) |
| blender-animation-retargeting (Mwni) | Drivers per bone, optional IK correction of feet and hands, then bake. Licence not shown on the page (R) | Not stated |
| KeeMap | GPL-3.0. Saves and loads a bone-map file. "tested and working on blender 3.3.1", so stale (R) | Not stated |
| Expy Kit | Converts bone names between Rigify, Unreal and Mixamo, constrains one armature to another, bakes, turns hips into root motion. Licence not shown (R) | Not stated |
| Mixaify, ReNim, mixamo_converter | Mixamo to Rigify for Blender 5; a bone-map retargeter; a batch Mixamo to Unreal converter (N) | The last is a batch tool (N) |
| RetargetKit | Paid, has a batch mode (N) | Yes (N) |
| A plain `bpy` script, no add-on | For each mapped bone add a world-space Copy Rotation constraint from source to target, Copy Location on the hips scaled by leg length, bake with visual keying, export glTF. It is what the add-ons wrap, and works once the rest poses are aligned (inf) | Yes: `blender -b -P script.py` (earlier notes) |
| three.js `SkeletonUtils.retargetClip(target, source, clip, options)` | Options: `names` or `getBoneName`, `hip`, `hipInfluence`, `hipPosition`, `scale`, `localOffsets`, `preserveBoneMatrix`, `preserveBonePositions`, `useTargetMatrix`, `useFirstFramePosition`, `fps`, `trim` (S). The official example needs a hand-written rotation offset for every limb bone (S), so each rig pair is trial and error | In principle: it has no drawing code (S, inf). Exporting from Node needs shims (inf) |
| Mesh2Motion | Fits its human skeleton into your own mesh and exports GLB (R) | A web app. A way to skin a mesh, not to retarget |
| Godot BoneMap, Unreal IK Retargeter, Unity Humanoid | In the earlier notes | Not for this pipeline |

### Recommended route

1. **Do not retarget the base.** Make the Quaternius universal rig the house skeleton. Build
   or adapt each class's mesh on it (Quaternius's CC0 bodies and outfits already are). Every
   UAL clip then plays on every class.
2. One headless Blender script per step, each asserting its output (the earlier notes'
   warning that Blender reports `FINISHED` regardless): import the in-place GLBs, print the
   bone list and each clip's length, drop or pose the finger bones, zero the hips'
   ground-plane track, mirror the clips that need it, export one GLB.
3. `gltfpack -cc` on the result, or the hand-made format, and inline it.
4. **Only the fill-in clips are retargeted**, offline, onto the house skeleton: KayKit's
   two-handed and dual-wield clips (CC0, so the results can be committed) and, if still short,
   a handful of Mixamo clips (results baked into the page, sources kept out of the repo). Use
   the Rokoko add-on's operators or a plain `bpy` constraint-and-bake script, with a saved bone
   map per source rig.
5. Pin the off hand to the weapon by IK at run time for every two-handed class, whatever the
   clip's source.

## 9. What was not read, and what is still unknown

Refused or failed, and left alone:

- opengameart.org returned 403 (the Quaternius listings there). Not retried.
- cgchannel.com refused an earlier session. Not tried.
- Mixamo's catalogue needs an Adobe sign-in. Not attempted. Its clip list is from memory.
- mocap.cs.cmu.edu failed on its certificate. Its terms are quoted second-hand from the
  RancidMilk page.
- The DAZ forum thread on Mixamo pairs returned 404, and a Google Sheet said to list Mixamo
  clips returned 410.
- github.com returned 503 for the gltfpack README page; the same file was read from GitHub's
  own raw host.
- Reddit and Fandom were not tried.
- Rokoko's free packs sit behind a form asking for a name and an email. Not filled in.
- quaternius.com's animation viewer is a canvas app whose clip list is not in its HTML. Its
  data files were not fetched.

Still unknown:

- **The Quaternius rig's exported bone names, joint count and rest pose.** Print them from the
  free GLB first.
- **Every clip's length**, and so how far each must be stretched.
- UAL2's exact contents and frame rate (the page's own counts disagree).
- Whether UAL's paid tiers may be committed to a public repo. The page states CC0 for the
  whole pack and nothing else, which would allow it. (R, inf) Worth one line to the author.
- KayKit's frame rate, root motion and bone names.
- How any clip looks. No clip was watched: every "fit" above is judged from a name.
- What is in Rokoko's free weapon pack and the Eric Jacobus pack.
- The measured size of the library after compression.

Search budget: 20 web searches were used.

## Sources

- Quaternius UAL1: https://quaternius.itch.io/universal-animation-library,
  https://quaternius.com/packs/universalanimationlibrary.html, its devlogs
  https://quaternius.itch.io/universal-animation-library/devlog/1326702/updated-files-v20-new-animation-library
  and https://quaternius.itch.io/universal-animation-library/devlog/1555893/added-root-motion-and-other-fixes,
  and https://store.godotengine.org/asset/quaternius/universal-animation-library/
- Quaternius UAL2: https://quaternius.itch.io/universal-animation-library-2,
  https://quaternius.com/packs/universalanimationlibrary2.html,
  https://digitalproduction.com/2026/02/10/130-animations-one-rig-zero-drama/
- Quaternius base characters: https://quaternius.com/packs/universalbasecharacters.html
- KayKit: https://kaylousberg.itch.io/kaykit-character-animations
- Mixamo FAQ thread:
  https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/m-p/13234775
- Mesh2Motion: https://github.com/Mesh2Motion/mesh2motion-app,
  https://github.com/Mesh2Motion/mesh2motion-assets,
  https://gamefromscratch.com/mesh2motion-open-source-mixamo-alternative/,
  https://digitalproduction.com/2025/10/30/mesh2motion-update-6-adds-explore-library-and-rebuilt-rigs
- Rokoko: https://www.rokoko.com/resources/rokoko-mocap-13-free-fight-animations,
  https://www.rokoko.com/resources/motion-library-10-free-fight-and-weapon-animations,
  https://www.rokoko.com/resources/motion-library-10-free-motion-assets-from-eric-jacobus-god-of-war,
  https://www.rokoko.com/mocap/free-mocap-assets
- Anderson Rohr: https://80.lv/articles/get-free-motion-capture-animations-every-month-for-one-year
- MoCap Online: https://mocaponline.com/pages/license, https://mocaponline.com/pages/free-animations,
  https://mocaponline.itch.io/free-3d-sword-animation-pack
- Kevin Iglesias: https://kevdev.itch.io/human-melee-animatons-free,
  https://kevdev.itch.io/human-melee-animations
- CMU as game clips: https://rancidmilk.itch.io/free-character-animations
- 100STYLE: https://www.ianxmason.com/100style
- Bandai Namco: https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset
- ActorCore: https://discussions.reallusion.com/t/free-fight-actorcore-pack-now-available/13717,
  https://forum.reallusion.com/Topic493214.aspx
- Paired animation: https://critpoints.net/2020/03/24/what-the-fuck-is-paired-animation/,
  https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine
- three.js (the `dev` branch): `src/animation/AnimationAction.js`, `AnimationMixer.js`,
  `AnimationUtils.js`, `examples/jsm/utils/SkeletonUtils.js`,
  `examples/webgl_animation_skinning_additive_blending.html`,
  `examples/webgpu_animation_retargeting.html` at https://github.com/mrdoob/three.js,
  https://threejs.org/manual/pages/animation-system.html,
  https://discourse.threejs.org/t/how-to-implement-bone-specific-animation-weighting-in-three-js/65329
- gltfpack: https://github.com/zeux/meshoptimizer (`gltf/README.md`, `gltf/gltfpack.cpp`)
- Retargeting add-ons: https://github.com/Rokoko/rokoko-studio-live-blender,
  https://github.com/Mwni/blender-animation-retargeting,
  https://github.com/nkeeline/Keemap-Blender-Rig-ReTargeting-Addon,
  https://github.com/pKrime/Expy-Kit
