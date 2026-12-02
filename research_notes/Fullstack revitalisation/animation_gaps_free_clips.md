# Free clips for the gaps the Quaternius free tiers leave (as of 1 December 2026)

Research only. Nothing was added to the repo but this file. No pack was downloaded, no account
was made and no form was filled in. This continues `combat_animation.md` and section 2 of
`character_models.md` in this folder and does not repeat them.

## How to read this file

Every claim carries one of these marks.

| Mark | Meaning |
| --- | --- |
| [source] | Read this session on the page or repo file linked beside it |
| [measured] | Read by me from the file itself: a GitHub tree listing, a JSON manifest, or the JSON header of a GLB fetched into memory (with HTTP range requests where the file was large). Nothing was saved to disk |
| [snippet] | Seen only in a search result's summary. The page was not opened |
| [memory] | Background knowledge, not verified this session |
| [inferred] | My reasoning from the above |

"Repo-safe" answers one question: may the raw files sit in this public GitHub repo?

| Licence class | Commercial use | Credit | Repo-safe |
| --- | --- | --- | --- |
| CC0 | yes | no | yes |
| MIT | yes | the licence notice must travel with the files | yes |
| CC BY | yes | yes | yes, with the credit beside the files |
| Unity Asset Store EULA | yes | no | **no** (no standalone redistribution; see `character_models.md` 2.7) |
| Fab Standard License | yes | no | **no** (see section 3.4) |

No clip was watched. Every "fit" below is judged from a clip's name and length.

## 1. Summary

- **The biggest find is Mesh2Motion's own clip library, which the earlier notes wrote off as "no
  new clips".** Its public repos hold 250 human clips under CC0. 87 are the free Quaternius
  clips. The other 163 are Mesh2Motion's own, mostly hand-keyed, and they include side and back
  dodges, strafes, a backward walk, two-handed swings, dual-wield cuts, a bow draw and release,
  rifle fire and reload, rope clips and three more deaths. [measured, source]
- **Those clips sit on a skeleton with the Quaternius Universal rig's bone names.** I read both
  skeletons first-hand. Quaternius: 65 joints. Mesh2Motion: the same 65 with `Head` spelt
  `head`, plus one `head_leaf`. Same parents throughout. The rest poses differ a little
  (shoulders and neck by 8 to 13 degrees, limb lengths by 2 to 5 cm), so moving a clip across is
  a rename and a rest-pose correction, not a full retarget. [measured]
- **A second repo-safe source: Explosive's "RPG Animations GLB FREE" on the Godot store, under
  MIT.** 64 unarmed clips: walk, run, strafe, sprint and turns "in 8 directions", blocks,
  dodges, dive rolls, knockdown, death. On its own skeleton, so it needs retargeting. [source]
- **Kevin Iglesias's free packs cover more than the earlier notes knew, and their licence is
  now read:** "Standard Asset Store EULA. Royalty-free and allowed for commercial use. Resale
  not allowed. Attribution not required." There are free Archer, Soldier and Basic Motions
  packs beside the Melee one, each with run and walk in eight directions and strafe-run in six,
  in place and with root motion. Usable, raw files out of the repo. [source]
- **100STYLE was undersold.** Every one of its 100 styles, "Neutral" included, has backwards
  and sidestep walks and runs. CC BY 4.0. [source]
- **Fab can be read and its free animation listings are mostly samplers in Unreal's own file
  format.** The licence allows use outside Unreal but not a public repo. [source]
- **Still nothing free:** a clip made as a parry, a held-and-struggling clip, a pump-action
  shotgun, diagonal strafes on the Quaternius skeleton, a two-handed spin attack, and reading
  a book while standing. Section 4 lists the nearest stand-ins.
- 20 web searches were used, of the 25 allowed.

## 2. Mesh2Motion in depth

| | |
| --- | --- |
| Pages | App repo https://github.com/Mesh2Motion/mesh2motion-app ; source art https://github.com/Mesh2Motion/mesh2motion-assets ; site https://mesh2motion.org/ ; app https://app.mesh2motion.org/ |
| Author | Scott Petrovic, with contributors [source: site and READMEs] |
| Licence, quoted | App repo `LICENSE-CC0.MD`: "All 3d models, blend files, rigs, animations / CC0 1.0 Universal". App README: "The art assets (3d models, rigs, animations) are all licensed under CC0." Assets repo `LICENSE`: the CC0 1.0 legal code. Site: "Free for personal or commercial use. Licensed under CC0." Code is MIT. [source] |
| My reading | Commercial use: yes. Credit: no. Repo-safe: **yes**. |
| Price and access | Free. Public GitHub, no account. [measured] |
| Count | 250 human clips in `static/assets/manifest.json` (generated 22 Nov 2026). 87 carry the tag `quaternius`, which is exactly the two free Quaternius tiers (45 + 42). 163 do not. 16 are tagged `motion-capture` (turns, cheers, fishing, golf, a salute, `Kick_Breach`). [measured] The site still says "Over 170 animations". [source] |
| How made | "hand-keyed" by the site's own statement. The 16 above come from BVH captures in `motion-capture/raw captures/`, retargeted with the Rokoko add-on; the folder's scripts name the mocopi suit. [source, measured] The author writes "I am also not the best animator". [source: app README] |
| Format | One GLB per clip, 57 to 81 KB each, at `static/assets/human/animations/<name>.glb` in the app repo. Written by glTF-Transform v4.5.1 with `EXT_meshopt_compression`, so a loader needs the meshopt decoder. [measured] One `.blend` per clip in the assets repo under `rigs/human/` (Blender 5.0 per its animator guide). [source] The web app exports chosen clips as GLB or FBX. [source] |
| Frame rate | 24 fps (manifest `fps: 24`). [measured] The Quaternius originals are 30. [earlier notes] |
| Root motion | In place by default: the `root` joint holds one key and only `pelvis` translates. Clips ending `_RM` (`-rm.glb`) animate `root`. [measured on `Strafe_left`, `Dodge_back`, `Dodge_back_RM`, `Two_Handed_Horizontal_Swing`] The animator guide: "Any root motion will be stripped out when Mesh2Motion loads an animation". [source] |
| Tracks | Every joint carries translation, rotation and scale tracks (198 channels). All but `pelvis` (and `root` in `_RM`) are a single constant key. Many rotation tracks hold two keys, so fingers and some limbs are static: in the two-handed swing about 20 joints really move. [measured] |
| Proportions | Realistic adult. Pelvis at 0.92 m against Quaternius's 0.95 m. [measured] |
| Dates | The one clip file whose history was checked (`dual-wield-combo.glb`) last changed on 7 Nov 2026; the app repo's latest commit is 29 Nov 2026. [measured] |

### The two skeletons, side by side

Quaternius's skeleton was read from `Male_Ranger.gltf` of "Modular Character Outfits - Fantasy
[Standard]", which Quaternius ships as CC0 and Mesh2Motion mirrors in its assets repo under
`CC0-packs/Quaternius/`. Mesh2Motion's was read from `static/assets/human/skeleton.glb`.
[measured]

Quaternius Universal rig, 65 joints in file order: `root, pelvis, spine_01, spine_02, spine_03,
neck_01, Head, clavicle_l, upperarm_l, lowerarm_l, hand_l`, then for each of index, middle,
pinky, ring and thumb `_01_l, _02_l, _03_l, _04_leaf_l`, the same arm for `_r`, then `thigh_l,
calf_l, foot_l, ball_l, ball_leaf_l` and the same for `_r`. So 53 working joints and 12 leaf
(tip) joints. **This settles the "bone names are not published" unknown in
`combat_animation.md` section 9.** [measured]

Mesh2Motion human, 66 joints: the same list with `head` in lower case and one extra,
`head_leaf`. Every joint has the same parent in both. [measured]

| Joint | Offset from parent, Mesh2Motion (m) | Quaternius (m) | Rest rotation differs by |
| --- | --- | --- | --- |
| `pelvis` | 0.917 up | 0.949 up | 1.9 degrees |
| `spine_01` | 0.104 | 0.128 | 3.1 |
| `clavicle_l` | (0.019, 0.123, 0.106) | (0.031, 0.174, 0.067) | 12.3 |
| `upperarm_l` | 0.202 | 0.192 | 12.7 |
| `lowerarm_l` | 0.297 | 0.251 | 1.3 |
| `hand_l` | 0.280 | 0.240 | 1.4 |
| `index_01_l` | 0.113 | 0.120 | 11.5 |
| `neck_01` | 0.175 | 0.215 | 11.1 |
| `head` | 0.132 | 0.083 | 8.3 |
| `thigh_l` | (0.089, 0.028, 0.046) | (0.091, 0.023, 0.000) | 0.6 |
| `calf_l` | 0.407 | 0.429 | 5.1 |
| `foot_l` | 0.433 | 0.459 | 2.0 |

All [measured]. What follows is [inferred]:

- The clips will not drop in unchanged. Playing a Mesh2Motion rotation track straight onto a
  Quaternius body would tilt the shoulders, neck and finger roots by the differences above.
- The fix is small and can be done once, offline, in headless Blender: load both armatures,
  constrain each Quaternius bone to the Mesh2Motion bone of the same name in world space, bake,
  keep only rotation tracks plus the pelvis position (scaled by 0.949 / 0.917), rename nothing
  but `head` to `Head`, drop the leaf joints. The bone map is the identity, which is the hard
  part of any other retarget.
- Mesh2Motion's forearm is 4 to 5 cm longer than Quaternius's, so the two hands will not meet
  on a weapon grip in the two-handed and bow clips. Pin the off hand by IK, as
  `combat_animation.md` section 8 already recommends for every two-handed class.
- Mesh2Motion itself moved the 87 Quaternius clips onto its rig, which shows the pair converts
  cleanly in the other direction.
- Resample 24 fps to the house rate, or let the runtime interpolate.

### Mesh2Motion's own clips that matter here

Lengths are from each GLB's header. "Loop" is the manifest's flag. All CC0, all [measured].
None carries the `quaternius` tag unless noted.

| Gap | Clip (file under `human/animations/`) | Length (s) | Note |
| --- | --- | --- | --- |
| 1 | `Strafe_left` (`strafe-left`), `Strafe_right` | 0.958 each | In place. One pace only (the jog's cycle is 1.167 s and the walk's 1.625 s). No diagonals |
| 1 | `Walk_Backwards` (`walk-backwards`) | 0.958 | In place |
| 1 | `Rifle_Walk`, `Rifle_Run`, `pistol-walk` | 1.292, 0.792, not read | Forward only, weapon held |
| 2 | `Dodge_left`, `Dodge_right`, `Dodge_back` and `_RM` of each | 1.0 each | The game's dodge is 0.26 to 0.46 s, so each plays at 2 to 4 times speed or is trimmed |
| 2 | `Fall_Tumbling` (`tumbling`), `backflip` | 1.5, not read | |
| 3 | `Two_Handed_Horizontal_Swing` | 1.625 | One direction. Mirror offline for the return sweep (`g2`, `s2`) |
| 3 | `Two_Handed_Overhead_Slam` | 1.792 | Chop and slam (`g3`, `s3`, `sslam`) |
| 3 | `Attack_Ground_Pound`, `Attack_Jump` | 2.958, 2.417 | Tagged abilities and melee |
| 3 | `Staff_Spin` (loop), `Staff_Combo`, `Spear_Thrust` | 0.792, 2.958, 1.333 | `Staff_Spin` is the nearest thing to a two-handed spin |
| 3 | `chop-wood`, `hammering`, `mining`, `shovel-dig` | not read | Work loops with a two-handed tool |
| 4 | `Dual_Wield_Combo` | 2.208 | One unsplit take: cut it into hits |
| 4 | `Dual_Wield_Cross_Slash` | 1.625 | The Assassin's `l3` |
| 4 | `Dagger Stab` (`dagger-stab`) | 1.417 | Thrust and lunge |
| 4 | `One_Hand_Slash_Combo`, `Knife_Throw`, `Kick_Spin` | 1.75, 1.167, 1.875 | |
| 5 | `Bow Pull Back` (`bow-pull`) | 2.5 | Draw |
| 5 | `Bow Pull Hold` (`bow-pull-hold`) | 2.458, two keys | A held aim pose |
| 5 | `Bow Release` (`bow-release`) | 1.0 | |
| 5 | `Bow` (`bow`, loop) | 3.667 | A whole draw-and-loose cycle |
| 6 | `Rifle_Idle` (loop), `Rifle_Fire`, `Rifle_Reload` | 1.917, 1.208, 2.708 | A long gun at the shoulder. No pump action, no aim up or down |
| 7 parry | `Weapon_Block`, `Defend` | 1.875, 0.917 | Blocks, not parries. `Weapon_Draw` (1.5) is also there |
| 7 held | `Levitate Idle` (loop), `Ledge Hang` (loop), `Rope_Hang` (loop), `Dizzy`, `Idle Hurt` | 1.917, 1.833, 2.958, 2.375, 1.625 | Hanging and dazed poses to build a struggle from |
| 7 grapple | `Rope Pull` (loop), `Rope Swing` (loop), `Spear_Throw`, `Grenade_Throw` | 1.333, 2.0, 1.333, 1.917 | A throw then a haul |
| 7 book | `Sitting Writing` (loop), `Pray`, `texting-walk`, `idle-listening` | 3.958, 3.958, not read | Nothing reads a book. `texting-walk` holds something up in one hand and looks at it |
| 7 death | `Death_A`, `Death_B`, `Death_C`, `Spin_Death` (`_RM`) | 4.583, 2.0, 2.5, 4.917 | `Death_D` (2.167) is the Quaternius free death. The game's `dead` state is 1.6 s |

## 3. The other sources found

### 3.1 Explosive, "RPG Animations GLB FREE" (Godot store)

- Page: https://store.godotengine.org/asset/explosive-llc/rpg-character-animations-pack-free/
  Publisher: Explosive LLC. [source]
- Licence: "License: MIT", linked to choosealicense.com. [source] Reading: commercial use yes;
  credit in the sense that the MIT notice must be kept with the files; repo-safe **yes**. The
  same publisher's free pack on the Unity Asset Store is under the Unity EULA instead, so take
  this one from the Godot store. [source, inferred]
- Contents: "64 polished unarmed animations": "walk, run, strafe, sprint, and turn in 8
  directions"; left and right punches, kicks, chained attacks; "blocks, dodges, and hit
  reactions from every angle"; stunned, knocked down, getup, death, revive; pickups, dive rolls,
  idles (standard, alert, injured). No weapon stances. Clip names are not listed. [source]
- Format GLB, download 12.49 MB, version 0.1.0 "marked unstable" by the publisher, last updated
  10 June 2026. [source]
- Skeleton, frame rate and root motion are not stated on the page. The publisher's converter
  repo says the full pack is one FBX per clip with a `Hips` bone and an option to strip root
  motion. [source: https://github.com/scotmcp/explosive.ws-to-godot] Explosive's own rig with
  realistic proportions. [memory]
- Whether the Godot store needs an account to download: not stated.
- The full pack (1,116 clips by the converter's README, with two-handed, bow and rifle stances
  in the Unity listing [snippet]) is paid. Its page answered HTTP 429 twice and was left.

### 3.2 Kevin Iglesias's free packs (itch.io)

- Pages: https://kevdev.itch.io/human-archer-animations-free ,
  https://kevdev.itch.io/human-soldier-animations-free ,
  https://kevdev.itch.io/basic-motions-free , https://kevdev.itch.io/human-melee-animatons-free
  (also Throwing, Spellcasting, Crafting, Dance and two Dwarf packs). [source]
- Licence, from the clip-list PDF of each pack: "License: Standard Asset Store EULA.
  Royalty-free and allowed for commercial use. Resale not allowed. Attribution not required."
  [source: https://www.keviniglesias.com/documentation/Human%20Archer%20Animations%20FREE.pdf
  and the Soldier and Melee PDFs] The itch pages themselves carry no licence text. [source]
  Reading: commercial use yes, credit no, repo-safe **no**.
- Price: "Name your own price". Downloads of 15 to 17 MB, one for Godot and Unreal and one for
  Unity, "Blender animation files included". [source]
- Every file exists for a masculine (`HumanM@`) and a feminine (`HumanF@`) rig. Own skeleton
  with a root bone `B-root`; a commenter found the FBX files import badly into Blender and the
  author says to use the Blender files. [source] Realistic proportions. [memory] Frame rate
  not stated.
- Archer FREE, 136 files: `BowShot01 - Load`, `BowShot01 - Hold`, `BowShot01 - Release`,
  `BowIdle01`, `BowIdle02`, `SheatheBack01_L/_R`, `02_L/_R`, `UnsheatheBack*`, four idles with
  transitions, `Run01_` and `Walk01_` in eight directions (`Forward`, `ForwardLeft`, `Left`,
  `BackwardLeft`, `Backward` and the right-hand three), `StrafeRun01_` in six (`Left`, `Right`
  and four diagonals), each also as `[RM]`. [source: the PDF]
- Soldier FREE, 128 files: `Rifle_Aim01`, `Rifle_Aim01_Shoot01`, `Rifle_Reload01`,
  `AssaultRifle_Aim01`, `_Aim01_Shoot01`, `_Reload01`, `Gun_Aim01`, `Gun_Aim02`, their shots
  and two reloads, `DualGun_*`, `Bazooka_*`, `Damage01`, `Damage02`, **`Death01`, `Death02`,
  `Death03`**, `ThrowGrenade01_L`, `WeaponHold_Rifle01`, and `Run01_` and `Walk01_` in eight
  directions with `[RM]` twins. [source: the PDF]
- Basic Motions FREE, 118 files: run in 8 directions at 4 m/s, sprint in 5 at 6 m/s, walk in 8
  at 2 m/s, turns, jump, fall, idles, talk; in place and root motion. [source: the page]
- Melee FREE, checked again from its PDF: `Attack2H01`, `Attack1H01_L`, `_R`,
  `AttackPolearm01`, `AttackShield01`, `CombatDamage01`, `Death01`, combat idles for one-handed,
  two-handed and polearm. **No parry and no dodge in the free pack**; a search summary that
  said otherwise was wrong. [source]

### 3.3 100STYLE, read again

- Page: https://www.ianxmason.com/100style/ . Ian Mason, Sebastian Starke, Taku Komura.
- "This work is licensed under a Creative Commons Attribution 4.0 International License."
  "For creative or commercial work please credit in an appropriate way", for example "The
  100STYLE Dataset - Ian Mason". [source] Commercial yes, credit yes, repo-safe **yes** with
  the credit.
- Each style has eight files: `BR`, `BW`, `FR`, `FW`, `ID`, `SR`, `SW`, `TR1`, that is
  backwards run and walk, forwards run and walk, idle, **sidestep run and walk** and a
  transition. "Neutral" is one of the styles. [source]
- BVH, 60 fps, a skeleton the page calls 28 bones while showing 23 joints. [source] Motion
  capture, so the takes travel across the floor and are long. [inferred] No fingers. [source:
  the retarget repo]
- Download from Zenodo (record 8127870), no account mentioned. Daniel Holden's retargeted FBX
  and BVH copies are at https://github.com/orangeduck/100style-retarget under the same CC BY
  4.0; the `Geno` mesh in that repo is "free for non-commercial research use" only, so take the
  motion and not the mesh. [source]
- Use: a sidestep and a backpedal at walk and run pace, cut to one cycle and retargeted. No
  diagonals.

### 3.4 Fab (Epic's store)

- The licence summary at https://www.fab.com/eula says a Fab Standard License holder may "Use
  the assets with any compatible tools (usage is not limited to Unreal Engine)", "Use the
  assets commercially or privately", "Commercially distribute your Projects with the Fab assets
  incorporated into it", and "Share the asset (directly, via a private repository or in the
  Project) with your collaborators". It may not "Resell or redistribute the asset for free on
  a standalone basis or allow others to do the same". "You are not required to give credit to
  the publisher". [source: the summary page; the full legal text was not returned]
- Reading: commercial use yes, credit no, **repo-safe no** (only a private repository is
  allowed). Content Epic itself made (Paragon, the Game Animation Sample) is Unreal-only.
  [earlier notes]
- The licence field on every listing page read showed only "-", so which licence a given free
  listing carries was not confirmed per listing. [source]
- Most listings carry a field "Allows usage with AI: No". What that forbids was not read. This
  project's art pipeline is run by an AI agent, so read that term before using any of them.
- Downloading needs an Epic account. [memory] Listings whose only format is "Unreal Engine"
  ship `.uasset` files, so the Unreal editor is needed to export FBX. [inferred]
- The free listings under https://www.fab.com/category/animation?is_free=1 and
  `/category/animation/combat?is_free=1` that were opened [source for every row]:

| Listing | Publisher | Holds | Format and rig | Use here |
| --- | --- | --- | --- | --- |
| Free Animation Library, `/listings/481ef75b-892b-424f-a213-f1cc058c9c19` | voxel vision | "Counter & Attack (7)", "Grappel (3)", Spear Attack (7), Jog (6), Walk (6), Roll (1), Slide (1), Revive & Downed (4), climbing, prone, cover | Unreal Engine only | Gap 7: the only free listing naming a counter and a grapple |
| Free Animation Pack, `/listings/8de31c5d-93bc-4bd4-9606-ca789ce91b99` | Gamma Studio | 24 mocap clips: male idle and "four walk loops (F/B/L/R)", female rifle idle and four rifle walk loops, aim-down-sights idle and four walks, injured idle and walk. "Free-to-use for both prototyping and commercial projects" | `.uasset`, UE5 Manny and Quinn, 120 fps, root motion and in place | Gaps 1 and 6 |
| Free Animation Set - Zipline - Skydiving - Glide - Paraglider - Dash - Falling, `/listings/f036035a-9edf-407a-99d3-4ef97924ddac` | Raul Jaramillo | "21 Free In - Place Looping Animations": Dash 3, Holding Rope 2, Zipline 4, Gliding 3, Falling 2, Skydiving 7 | Unreal Engine only | Gap 2 (dash), gap 7 (rope) |
| MC Sample Animation Pack, `/listings/fba58a40-dc18-475a-b726-b04345f39697` | MoCap Central | "120+ animations". Its list (a public sheet) has `am_OrcHammer_Loco_Walk_` `Bwd`, `Left`, `Right` and four diagonals, each also `_NoRM`, and `am_OrcHammer_Idle_01`; knockdowns; no dodges, bows, guns or deaths | Unreal Engine only, UE5 Mannequin, 30 fps | Gap 1 with a two-handed hammer carried |
| RamsterZ Free Anims Volume 1, `/listings/9319491d-0e91-422c-9b67-ad4bf6c01a02` | RamsterZ | Hand melee 3, hand to hand 10, **paired anims 25**, gestures 2. "Root motion ready" | Unreal Engine only | Gap 7: the only free paired set seen. What the pairs are is not listed |
| Free Sample Animation Set, `/listings/5b737d10-b4cd-4294-8f6b-757b9088039d` | VanillaLoop | 15 clips, one per paid pack: "Sideways movement loop", forward roll, "Two-handed rope pulling loop (Unreal Engine only)", pickaxe loop | Unreal and Unity, UE5 Mannequin | Minor |
| Pistol and Rifle Locomotion Animations 1700, `/listings/509f8c0a-3eb8-46cb-bda9-3cf1a48d6aa0` | Kingboars | Two sets of 844 clips, pistol and rifle: walks, runs, sprints, crouch, jumps, starts and stops | **FBX**, "cbp UEFN mannequin". Where the motion comes from is not stated | Gap 6 locomotion. Origin unclear, so treat with care |
| Free Anims Mix Pack, `/listings/6eea6416-92c7-498e-a005-f5d604690bcb` | Jane Gintsar | 10 clips, one "Sword fight", one "Shooting", one "Death scene" | Unreal Engine only | Minor |
| Free Animations Pack and Pack 2 | SoerGame | Unnamed picks from fighting, magic and social packs | Unreal Engine only | Unknown |

  Seen in the listing but not opened: "Dynamic Falling & Rolling Animation Pack - Free Asset"
  (DZTFIX KATSU), "Mega Spear Animation Pack" (Infectedfury), "Struggle to Ascension -
  Animation Pack" (Ursa.Animation), "Animated Tactical Soldier" (ebbelende3D), "Brawler
  Animations - Free" and "Martial Art Animations - Sample" (SainDeveloper), four fight mocap
  packs by Mocap.in, "MoCap Online Free Animation Pack", "Mage Collection Samples - Free" (Rapa
  Motion).
- No free greatsword, bow or dual-blade animset was found on Fab. Those are paid, 39.99 to
  49.99 USD each. [snippet] No animation pack was in the limited-time free slot this autumn.
  [snippet]

### 3.5 Sketchfab (data API, `api.sketchfab.com/v3/search`)

Fifteen queries, animated and downloadable, once with `license=cc0` and once with `license=by`.
The CC0 filter returned nothing useful (one triceratops skeleton). Under CC BY the results are mostly
franchise rips. Facts are the API's fields. [source] Licence text for each kept item: "Author
must be credited. Commercial use is allowed." Download needs a Sketchfab account. [memory]
Clip names are not in the API. Each is on its own rig.

| Model | Author | Clips, faces | Notes |
| --- | --- | --- | --- |
| Animated Warrior, https://sketchfab.com/3d-models/animated-warrior-b554d2a933134a2788832982afae359e | fikso | 28, 15,982 | Tags `greatsword`, `two-handed`, `hacknslash`. "Old project that was made for a game. Animations could be better". Gap 3 |
| Priestess, https://sketchfab.com/3d-models/priestess-a7556957754d428ea59f23f01c086e1f | tranb95 | 48, 33,784 | "Main character of Project W. She is able to slay yokai with her bow and arrows". Gap 5 |
| PS1/Low Poly Night Vision Special Forces Soldier, https://sketchfab.com/3d-models/ps1low-poly-night-vision-special-forces-soldier-afb42573fa5f4fd2af09c9929d9ccd93 | jellypack | 9, 1,010 | "Handful of basic animations/poses with an SMG and Shotgun". Gap 6, poses more than clips |
| Dwarf adventurer, https://sketchfab.com/3d-models/dwarf-adventurer-b920dc867d2d44329c4f1b364904f1f5 | ivsart | 11, 3,410 | Two-handed axe: "walk, jump, attack, take hit, run, idle". Dwarf proportions |

### 3.6 Read and found to add nothing

- **KinemIQ**, https://kinemiq.itch.io/free-game-animations : "460 Free Game Animations" is a
  repackaging: 175 Quaternius clips (CC0), 170 from 100STYLE (CC BY 4.0) and 115 from the
  ACCAD Open Motion Project (CC BY 3.0). The itch zips (2.4 MB FBX, 2.1 MB GLB) hold only the
  CC0 part at 30 fps; the rest needs an account on its site. [source] No new motion.
- **monogon, "Free Essential Animation pack"**, https://maxparata.itch.io/cc0-animations : CC0,
  name your price, 205 kB, five clips (Idle, Run, Attack (Sword), Hit, Death). [source]
- **MoCap Central's sample list** (the public sheet its site redirects to): 99 names, covered
  in 3.4. [source]
- **Cinevva's catalogue and guide**: clip counts only for older Quaternius files, and clip
  names for one (`Casual_Female`: `Death, Defeat, Idle, Jump, PickUp, Punch, RecieveHit, Roll,
  Run, Run_Carry, Shoot_OneHanded, SitDown, StandUp, SwordSlash, Victory, Walk, Walk_Carry`).
  Counts: Ultimate Modular Women `Soldier` 24, Zombie Apocalypse Kit characters 20, Toon
  Shooter Kit soldier 17, Cyberpunk Kit character 22, Ultimate Animated Character Pack 17.
  [source: https://app.cinevva.com/game-assets/free-3d-character-models and its
  `verified-files.json`] So the Ultimate Animated Character Pack has no strafe, dodge,
  two-handed, bow or long-gun clip. The other packs' names could not be read.
- **Older Quaternius packs** otherwise: the Ultimate Modular Men and Women shared
  `Animations.fbx` holds `Run_Back`, `Run_Left`, `Run_Right`, `Run_Shoot`, `Idle_Gun`,
  `Gun_Shoot`, `Sword_Slash`, `Roll`, kicks and punches, and the RPG Character Pack's Ranger
  and Rogue hold a bow shot and dagger attacks. [memory, not verified: no page lists them]
  Each is on its own older rig with stylised proportions. [earlier notes]
- **ACCAD Open Motion Project** (Ohio State): CC BY 3.0, but dance, walking and performance
  takes in `.amc/.asf` and `.c3d`; no combat. [snippet]
- **Blender Studio**: its character library is CC BY but holds rigs and pose libraries, not
  game clips. [snippet]
- **Unity Asset Store**, two free listings on the standard EULA: Explosive's "RPG Character
  Mecanim Animation Pack FREE" (9.5 MB, v2.5.2, 6 May 2025) and Blink's "FREE - 32 RPG
  Animations" (7.5 MB, v1.1, 28 Mar 2022). [source] The pages were cut off before their clip
  lists. Out of the repo, and a Unity account and editor are needed to unpack them. [memory]

## 4. A table for each gap

Best first. KayKit, the Quaternius paid tiers and Mixamo are in `combat_animation.md` and are
named here only to place them.

### Gap 1. Sideways and backward movement

| Candidate | Clips | Rig | Licence class | Repo-safe | Catch |
| --- | --- | --- | --- | --- | --- |
| Mesh2Motion (section 2) | `Strafe_left`, `Strafe_right`, `Walk_Backwards`, 0.958 s each, in place | Quaternius names, 66 joints, realistic | CC0 | yes | One pace, no diagonals. Rest-pose correction needed. 24 fps |
| Explosive RPG Animations GLB FREE (3.1) | "walk, run, strafe, sprint, and turn in 8 directions", unarmed | Own, realistic | MIT | yes | Clip names, frame rate and root motion unread. Version "unstable". Full retarget |
| Kevin Iglesias Basic Motions, Archer, Soldier FREE (3.2) | `Run01_` and `Walk01_` in 8 directions, `StrafeRun01_` in 6, each in place and `[RM]` | Own, realistic, two body types | Unity EULA | **no** | The most complete free eight-way set. Raw files stay out of the repo. Full retarget |
| 100STYLE, style "Neutral" (3.3) | `Neutral_SW`, `_SR`, `_BW`, `_BR` (sidestep and backwards walk and run) | 23 or 28 joint BVH, realistic, 60 fps | CC BY 4.0 | yes | Motion capture that travels: cut one cycle and take out the travel. No diagonals. Credit |
| Fab: Gamma Studio, MoCap Central (3.4) | Walk loops F/B/L/R; hammer-carry walks in 8 directions | UE5 Mannequin | Fab Standard | **no** | Unreal-format files, Epic account |
| KayKit | `RUNNING_STRAFE_LEFT`, `_RIGHT`, `WALKING_BACKWARDS` | 41 joints, chibi | CC0 | yes | Known. Chibi limbs |

Diagonals at run pace can be blended from forward, side and back clips in the runtime, which
is what an eight-way blend does anyway. [inferred]

### Gap 2. Side and back dodges, forward dash

| Candidate | Clips | Rig | Licence class | Repo-safe | Catch |
| --- | --- | --- | --- | --- | --- |
| Mesh2Motion | `Dodge_left`, `Dodge_right`, `Dodge_back`, 1.0 s, in place and `_RM` | Quaternius names | CC0 | yes | Too long: play at 2 to 4 times speed or trim. No forward dash of its own; the Quaternius free `Sword_Dash_RM` and `Roll` are the forward moves |
| Explosive RPG Animations GLB FREE | "dodges", "dive rolls" | Own | MIT | yes | Names and directions unread |
| KayKit | `DODGE_` four ways | chibi | CC0 | yes | Known |
| Fab: Raul Jaramillo | Dash, 3 in-place loops | Epic skeleton | Fab Standard | **no** | Unreal-format files |

This is the gap Mesh2Motion closes best: its three dodges are what Quaternius sells in the
Universal Animation Library's Pro tier (left and right only), plus a back dodge that no
Quaternius tier lists.

### Gap 3. Two-handed chains

| Candidate | Clips | Rig | Licence class | Repo-safe | Catch |
| --- | --- | --- | --- | --- | --- |
| Mesh2Motion | `Two_Handed_Horizontal_Swing` 1.625 s, `Two_Handed_Overhead_Slam` 1.792 s, `Attack_Ground_Pound` 2.958 s, `Attack_Jump`, `Staff_Spin`, `Staff_Combo` | Quaternius names | CC0 | yes | One sweep direction (mirror it). No greatsword spin. Hands will need IK. Few joints are keyed, so expect stiff motion |
| Sketchfab "Animated Warrior" (3.5) | 28 clips, tagged greatsword and two-handed | Own | CC BY | yes | Clip names unknown. Author: "Animations could be better". Sketchfab account. Full retarget |
| KayKit | `MELEE_2H_ATTACK_CHOP`, `_SLICE`, `_SPIN`, `_SPINNING`, `_STAB` | chibi | CC0 | yes | Known. The only free spin |
| Kevin Iglesias Melee FREE | `Attack2H01`, `CombatIdle2H01` | Own | Unity EULA | **no** | One attack |
| Fab: MoCap Central | Hammer-carry idle and walks | UE5 Mannequin | Fab Standard | **no** | No attacks |

### Gap 4. Dual daggers

| Candidate | Clips | Rig | Licence class | Repo-safe | Catch |
| --- | --- | --- | --- | --- | --- |
| Mesh2Motion | `Dual_Wield_Combo` 2.208 s, `Dual_Wield_Cross_Slash` 1.625 s, `Dagger Stab` 1.417 s, `Knife_Throw` | Quaternius names | CC0 | yes | The combo is one take to be cut up. No spin (`Kick_Spin` or `Staff_Spin` as a base). Lunge is Quaternius's `Sword_Dash_RM` |
| KayKit | `MELEE_DUALWIELD_ATTACK_CHOP`, `_SLICE`, `_STAB` | chibi | CC0 | yes | Known |

Nothing else free was found. Dual-wield packs on itch and Fab are paid (from 6.29 USD).
[snippet]

### Gap 5. Bow

| Candidate | Clips | Rig | Licence class | Repo-safe | Catch |
| --- | --- | --- | --- | --- | --- |
| Mesh2Motion | `Bow Pull Back` 2.5 s, `Bow Pull Hold`, `Bow Release` 1.0 s, `Bow` (3.667 s cycle) | Quaternius names | CC0 | yes | No aim up or down, no rapid-shot loop. The draw is five times the game's longest wind-up |
| Kevin Iglesias Archer FREE | `BowShot01 - Load`, `- Hold`, `- Release`, `BowIdle01`, `02`, sheathe and unsheathe, eight-way movement | Own | Unity EULA | **no** | Front shot only. Out of the repo |
| KayKit | `RANGED_BOW_DRAW`, `_DRAW_UP`, `_AIMING_IDLE`, `_RELEASE`, `_RELEASE_UP` | chibi | CC0 | yes | Known. Has the upward shot |
| Sketchfab "Priestess" | 48 clips on a bow-armed character | Own | CC BY | yes | Names unknown |

Rapid shots: loop `Bow Release` into a shortened `Bow Pull Back`. Aim up and down: an additive
spine pose in code. [inferred]

### Gap 6. Long gun and shotgun

| Candidate | Clips | Rig | Licence class | Repo-safe | Catch |
| --- | --- | --- | --- | --- | --- |
| Mesh2Motion | `Rifle_Idle`, `Rifle_Fire` 1.208 s, `Rifle_Reload` 2.708 s, `Rifle_Walk`, `Rifle_Run` | Quaternius names | CC0 | yes | A rifle, not a pump-action. No aim poses |
| Kevin Iglesias Soldier FREE | `Rifle_Aim01`, `Rifle_Aim01_Shoot01`, `Rifle_Reload01`, the same for `AssaultRifle_`, `WeaponHold_Rifle01` | Own | Unity EULA | **no** | Out of the repo |
| KayKit | `RANGED_2H_AIMING`, `_SHOOT`, `_SHOOTING`, `_RELOAD` | chibi | CC0 | yes | Known |
| Sketchfab jellypack soldier | SMG and shotgun poses, 9 clips | Own, 1,010 faces | CC BY | yes | Poses more than clips |
| Fab: Gamma Studio; Kingboars | Rifle idle and walks; 844 rifle locomotion clips in FBX | UE mannequins | Fab Standard | **no** | Locomotion only |

**No free pump or shell-by-shell reload exists in anything read.** The only one found is paid
and Unreal-only (KaidoomDev on Fab, 5.74 GBP). [source] A pump can be faked on `Rifle_Fire`
by sliding the off hand back and forward along the barrel in code. [inferred]

### Gap 7. Parry, held, grapple, book, deaths

| Need | Best free | Licence class | Repo-safe | Catch |
| --- | --- | --- | --- | --- |
| Parry or deflect | Mesh2Motion `Defend` (0.917 s) or `Weapon_Block`, played fast; Explosive's "blocks" | CC0; MIT | yes | **No clip anywhere free is made as a parry.** Fab's voxel vision sampler has "Counter & Attack (7)" (Unreal format, not repo-safe). Paid: Kevin Iglesias Human Melee, 11.50 USD on sale |
| Held and struggling | Mesh2Motion `Levitate Idle`, `Ledge Hang`, `Rope_Hang` as a hanging base with code-driven struggle | CC0 | yes | **Nothing free shows a grabbed victim.** RamsterZ's free Fab pack has 25 unnamed paired clips (Unreal format). Paid: "Silent Grab & Hostage Animation Pack", 14.56 GBP, grab, struggle and break-free with matching victim files |
| Grapple throw and pull | Mesh2Motion `Spear_Throw` or `Knife_Throw` then `Rope Pull` (loop, 1.333 s); `Rope Swing` for travel | CC0 | yes | No one clip does both. The game's `grapple` state is 0.3 s, so one fast throw frame may be all that shows. Fab's voxel vision has "Grappel (3)" |
| Reading a book in one hand | Quaternius free `Idle_Lantern` for the raised arm with a head tilt in code; Mesh2Motion `texting-walk` for the look-down | CC0 | yes | **No standing reading clip found free.** Mesh2Motion's `Sitting Writing` and `Pray` are seated or two-handed |
| Second and third death | Mesh2Motion `Death_B` (2.0 s), `Death_C` (2.5 s), `Death_A` (4.583 s), `Spin_Death` | CC0 | yes | Trim to the game's 1.6 s. Also Kevin Iglesias Soldier FREE `Death01` to `03` (not repo-safe), Explosive's death and knockdown (MIT), KayKit `DEATH_A`, `_B` |

## 5. Against the Quaternius paid tiers

What the two paid tiers (about 25 USD) add, and where a free source now matches it:

| Paid tier adds | Free match found | Verdict |
| --- | --- | --- |
| Dodge left and right (UAL1 Pro) | Mesh2Motion, plus a back dodge | Matched, if the clips look acceptable |
| Bow notch, shoot, aims, rapid loop (UAL2 Source) | Mesh2Motion draw, hold, release | Partly: no aims, no rapid loop |
| Jog and walk in eight directions (UAL1 Pro, UAL2 Source) | Mesh2Motion has three directions at one pace. Explosive (MIT) and Kevin Iglesias (not repo-safe) have eight on other rigs | Not matched on the house skeleton. This is now the main reason to pay |
| Second death (UAL1 Pro) | Mesh2Motion has three more | Matched |
| Two-handed spell, kick, more hits, uppercut, ground pound | Mesh2Motion `two-hand-blast`, four kicks, `Attack_Ground_Pound` | Partly |

And what no Quaternius tier has at all, which Mesh2Motion gives free on the same bone names:
two-handed swing and slam, dual-wield combo and cross slash, dagger stab, rifle fire and
reload, rope pull and swing. So for those Mesh2Motion is better than the paid tiers. The
doubt is quality: Quaternius's clips are the work of a full-time animator and Mesh2Motion's
are, by its author's own account, not. [inferred]

## 6. Excluded, with the reason

| Source | Reason |
| --- | --- |
| SFU Motion Capture Database, https://mocap.cs.sfu.ca/ | Non-commercial: "The data cannot be used for commercial products or resale" [source]. It has kendo and wushu takes |
| Ready Player Me Animation Library, https://github.com/readyplayerme/animation-library | Locked to its avatars: "Any use of the Animations with avatars or characters other than those from Ready Player Me is prohibited"; "You may not redistribute, sell, or otherwise transfer the Animations" [source: `LICENSE.md`]. Locomotion, dance, idle and expression only, no combat |
| Truebones free packs (Gumroad) | Unclear. Terms dated 2019 say "Re-Distribution or ReSale ... is strictly prohibited" and ask for credit; commercial use is not stated; the free offers were time-limited codes [snippet]. The one page opened returned only its title |
| Motifect Combat, Fantasy & Magic and Emotes packs (Fab and itch) | "Generated with AI: Yes", and "Free for personal and commercial use in Unreal projects" reads as engine-bound [source]. 40 combat clips of 3 to 8 s |
| "Paragon animations retargeted to Manny" (Kingboars, Fab) | Paragon is Epic's own content, Unreal-only [earlier notes]. Listing not opened |
| Meshy animation library | Its parry and block clips are Pro-only and free-tier output is for personal use [snippet] |
| Cascadeur | Free plan allows no commercial use; its samples are not game clips [snippet] |
| GameDevHero two-handed and dual-sword packs (itch, Fab) | Paid: Two Handed Sword Animation V3 is 17.99 USD on sale, 471 clips on the UE5 mannequin with FBX and Mixamo copies [source]. A free sample of 108 clips is offered for joining its Discord [snippet], which needs an account |
| "Silent Grab & Hostage Animation Pack" and "Pump-Action shotgun Character Animation Pack" (Fab) | Paid, 14.56 and 5.74 GBP [source] |
| oudarya "Humane Basics", https://oudarya.itch.io/human-basics | Labelled CC0 but the files need 2.50 USD or more, so not free of charge [source] |
| Sketchfab "Sword Animations" (plankusgankus) | Labelled CC BY but "sword and knight from mixamo": the character is Adobe's and cannot be passed on [source] |
| Sketchfab "Modern Army Soldier with +24 pro Animations" (m152027350) | Labelled CC BY; the author describes "combining and merging" clips without saying where they came from [source]. Unclear origin |
| Sketchfab franchise rips under a CC BY label | Fortnite skins, three Digimon, two Goblin Slayer characters, FNAF characters, Tarisland and Mir4 dragons, and a "Windblown Free Download For PC" spam entry [source: API listings] |
| Sketchfab first-person weapon sets (DuqueCD7, ccransh, teenjust500, dan741vlasov, barcodegames) | Arms and gun only, no body [source: tags and names] |
| Bandai Namco, LaFAN1, ActorCore, Rokoko's form, MoCap Online | As in `combat_animation.md` |

## 7. Refusals and failed reads, all left alone

- `cdn.cinevva.com` answered HTTP 403 to header reads of five Quaternius GLBs. One attempt,
  not retried, no other route tried. So the clip names of Ultimate Modular Women, Zombie
  Apocalypse Kit, Toon Shooter Kit and Cyberpunk Kit were not read.
- `www.explosive.ws` answered HTTP 429 twice, minutes apart. Left.
- `truebones.gumroad.com` returned a page with only its title.
- `assetstore.unity.com` pages were cut off before the description and package contents.
- Fab listing pages read normally but show no licence name; `www.fab.com/eula` gave the summary
  only.
- `store.godotengine.org`'s search listing returned no animation packs (it needs scripts).
- Sketchfab's `license=cc0` filter returned no results for twelve of fifteen queries and no
  humanoid for the other three. Whether that is the truth or the filter is not known.
- Kevin Iglesias's clip lists are PDFs. The PDF reader here was missing a tool, so the text was
  pulled out of the downloaded PDFs with a short script. Not a site refusal.
- Not tried at all, as told: opengameart.org, itch.io browse and tag listings, cgchannel.com,
  Reddit, Fandom, Google Drive file downloads, `assetstore-fallback.unity.com`.

## 8. Still unknown

- **How any of these clips look.** Above all Mesh2Motion's: open
  https://app.mesh2motion.org/ and watch the two-handed, dual-wield, dodge and bow clips before
  building on them.
- Whether Mesh2Motion's app, given a Quaternius character that already has its skeleton, keeps
  that skeleton on export or swaps in its own.
- Whether the in-place strafes drift at the pelvis. The binary data is meshopt-compressed and
  was not decoded.
- Explosive's free pack: clip names, skeleton, frame rate, whether the Godot store wants an
  account, and why the version is marked unstable.
- What RamsterZ's 25 free paired clips are, and what Fab's "Allows usage with AI: No" forbids.
- The clip names in "Animated Warrior" and "Priestess" on Sketchfab.
- The clip names baked into the older Quaternius packs other than the one listed in 3.6.
- Whether a Fab listing shown as "From Free" has a paid tier with different terms.

## Sources

- Mesh2Motion: https://github.com/Mesh2Motion/mesh2motion-app (`README.md`, `LICENSE-CC0.MD`,
  `API.md`, `static/assets/manifest.json`, `static/assets/human/skeleton.glb` and about 55
  clip headers), https://github.com/Mesh2Motion/mesh2motion-assets (`README.md`,
  `ANIMATOR-README.md`, `LICENSE`, `motion-capture/README.md`, the tree, and
  `CC0-packs/Quaternius/.../Outfits/Male_Ranger.gltf`), https://mesh2motion.org/
- Explosive: https://store.godotengine.org/asset/explosive-llc/rpg-character-animations-pack-free/ ,
  https://github.com/scotmcp/explosive.ws-to-godot ,
  https://assetstore.unity.com/packages/3d/animations/rpg-character-mecanim-animation-pack-free-65284
- Kevin Iglesias: https://kevdev.itch.io/ and the four pack pages in 3.2;
  https://www.keviniglesias.com/documentation/ (the Archer, Soldier and Melee FREE PDFs)
- 100STYLE: https://www.ianxmason.com/100style/ , https://github.com/orangeduck/100style-retarget
- Fab: https://www.fab.com/eula , https://www.fab.com/category/animation?is_free=1 ,
  https://www.fab.com/category/animation/combat?is_free=1 and the listings in 3.4 and 6;
  MoCap Central's list at https://mocapcentral.com/pages/sample-animation-list
- Sketchfab data API: `https://api.sketchfab.com/v3/search` and `/v3/models/<uid>`
- itch.io: https://itch.io/c/6601079/game-assets-animations , https://itch.io/c/3111779/animations-3d ,
  https://itch.io/c/5402768/3d-animations , https://kinemiq.itch.io/free-game-animations ,
  https://maxparata.itch.io/cc0-animations , https://oudarya.itch.io/human-basics ,
  https://gamedev-hero.itch.io/two-handed-sword-animation-v3
- Cinevva: https://app.cinevva.com/game-assets/free-3d-character-models ,
  https://app.cinevva.com/guides/character-workflow/verified-files.json ,
  https://app.cinevva.com/guides/free-character-animations-rigging
- Excluded: https://mocap.cs.sfu.ca/ ,
  https://github.com/readyplayerme/animation-library (`LICENSE.md`)
