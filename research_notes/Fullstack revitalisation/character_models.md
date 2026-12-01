# Free rigged low-poly character models for DungeonRaze (as of 1 December 2026)

Notes on method. Read on 1 December 2026. Research only: nothing was added to the repo but this file. Every claim carries one of these marks:

- **[source]** read on the page linked beside it in this session.
- **[measured]** read by me from the file itself: a public Google Drive folder listing (names and sizes), a GitHub tree, or the JSON header of a GLB fetched with an HTTP range request and parsed in memory. No pack was saved to disk.
- **[snippet]** seen only in a search result's summary, the page itself not read.
- **[secondary]** read on a third party's page about the asset, not the author's own page.
- **[repo]** read in this repository.
- **[inferred]** my reasoning from the above; not measured, not read anywhere.
- **[memory]** background knowledge, not verified this session.

Refused reads, left refused: OpenGameArt (HTTP 403), itch.io's browse and tag listings (403; individual itch.io product pages read normally and were used), `assetstore-fallback.unity.com` (denied by the permission system, final), Google Drive anonymous file downloads ("Quota exceeded" on six Quaternius files; folder listings still read). 100avatars.com and two itch.io sub-pages returned 404. Reddit and Fandom were not tried. Sketchfab's search page renders empty without scripts, so its public data API (`api.sketchfab.com/v3`) was read instead. 11 web searches were used.

Earlier notes this builds on, not repeated here: `research_notes/Multiplayer and engine options/asset_pipeline_blender.md` (sections 3, 4, 5, 11) and `web_3d_engines.md`.

## 1. What changed since the 20 November notes, and the headline findings

1. **Quaternius is no longer all CC0.** A new "Quaternius Asset License (QAL) v1.0", "Last updated: 8/28/2026", now covers the two newest character packs (Bestiary - Dungeon Monsters Kit, August 2026, and Characters - Fantasy Races, November 2026). Every other Quaternius pack page read still says CC0. QAL allows free commercial use with no credit but forbids redistributing the assets themselves "whether for free or for payment". [source: https://quaternius.com/license.html and each pack page] For this project that means QAL files are in the "usable but must stay out of the public repo" class, with Mixamo. Detail in section 2.2.
2. **Two free shared-skeleton families exist, and each has its own free animation library.** KayKit (41-joint `Rig_Medium`, chunky toy-like figures, about 6k triangles, one tiny gradient texture, 161 free clips) and the Quaternius "Universal" family (65-joint UE5-style rig, about 13k triangles, 2K textures, 262 clips of which about 87 are free). A class roster with an outfit shop should be built on one of the two; everything else found is a one-off model on its own rig.
3. **With no money spent, five of the nine classes are covered on one rig** (KayKit: Knight, Barbarian, Mage, Rogue with a hooded variant, Ranger). The four that are not (plague-doctor Healer, Enforcer, Sapper, Riftwalker) have candidates only on other rigs, or need a new head, hat or coat mesh made for the house rig.
4. **There is no CC0 plague doctor anywhere I could read.** There are three original CC-BY ones on Sketchfab (1.7k, 4.8k and 6.2k faces) and a free one on the Unity Asset Store that must stay out of the repo.
5. **Drive downloads from quaternius.com can fail without a Google sign-in** ("Quota exceeded" today); itch.io and the KayKit GitHub repos are the reliable no-account routes.

## 2. The sources in depth

### 2.1 KayKit (Kay Lousberg): the lightest shared-rig family

| | |
| --- | --- |
| Pages | Adventurers https://kaylousberg.itch.io/kaykit-adventurers ; Skeletons https://kaylousberg.itch.io/kaykit-skeletons ; Character Animations https://kaylousberg.itch.io/kaykit-character-animations ; creator page https://kaylousberg.itch.io/ |
| Licence, quoted | "Free for personal and commercial use, no attribution required. (CC0 Licensed)"; asset licence field "Creative Commons Zero v1.0 Universal"; the page also asks "please don't resell unmodified copies or claim them as your own" [source: all three pages]. The GitHub `LICENSE.txt` says "License: (Creative Commons Zero, CC0) ... This content is free to use in personal, educational and commercial projects." [measured: repo file] |
| Format | `.FBX` and `.GLTF`/`.glb`; `.blend` only in the paid Source tier [source] |
| Free characters | Adventurers Free 2.0: Knight, Barbarian, Rogue (plus `Rogue_Hooded`), Mage, Ranger. Skeletons Free 1.1: Warrior, Rogue, Mage, Minion [source] |
| Paid, still CC0 | Adventurers Extra ($7.95 listed, $3.97 in the download box): Engineer with turret, Druid, `Barbarian_Large`, and 3 alternative textures for each of the 8 characters. Skeletons Extra: Skeleton Golem ("big bulky"), Necromancer, one alternative texture. Mystery Monthly Series 4, 5 and 6: $19.99 each ($13.39 on sale today), 43 characters in all (see 2.1.1) [source] |
| Download | itch.io, "Name your own price", so $0 works [source]; no itch.io account is needed for a $0 download [memory]. Sizes: Adventurers Free 2.0 12 MB, Skeletons Free 1.1 7.7 MB, Character Animations Free 1.1 14 MB [source]. Version 1.0 of both character packs is also on GitHub with no account: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 (24 MB repo) and https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0 (20 MB), zip at `/archive/refs/heads/main.zip`, single files under `addons/<pack>/Characters/gltf/` [measured]. The GitHub copies are 1.0 and have no Ranger. |
| Triangles | Version 1.0 GLBs, whole file including every weapon and accessory mesh in it: Knight 6,952 (15 meshes), Barbarian 6,543 (13), Rogue_Hooded 6,035 (12), Mage 5,683 (12); Skeleton Warrior 5,934, Minion 5,288, Rogue 5,278, Mage 4,588 [measured]. The body alone is therefore under about 5k [inferred]. Pages say only "low poly optimized" [source]. |
| Texture | "a single gradient atlas texture (1024x1024) that can be downsampled to 128x128" [source]. The PNGs are 14 to 17 KB each, one per character, one material (two on skeletons) [measured]. |
| Skeleton | 41 joints, identical across all eight 1.0 files: `root, hips, spine, chest, head, upperarm.l, lowerarm.l, wrist.l, hand.l, handslot.l, upperleg.l, lowerleg.l, foot.l, toes.l` (and `.r`), plus 18 IK and control bones (`kneeIK.l, control-toe-roll.l, control-heel-roll.l, control-foot-roll.l, heelIK.l, IK-foot.l, IK-toe.l, elbowIK.l, handIK.l` and `.r`). So 23 deforming joints, no fingers, and a `handslot` bone per hand for weapons [measured]. The animation pack names two rigs, "Rig_Medium" for regular characters and "Rig_Large" for large ones [source]. |
| Animation library | KayKit Character Animations: 161 clips (free tier "150+"), Rig_Medium "100+", Rig_Large "25+"; categories General, Movement (Basic and Advanced), Melee Combat, Melee Ranged, Simulation, Special, Tool; version 1.1 dated 10 Dec 2025; CC0 [source]. The 1.0 character GLBs each embed 76 clips, among them `1H_Melee_Attack_Chop/Slice_Diagonal/Slice_Horizontal/Stab`, `2H_Melee_Attack_Chop/Slice/Spin/Stab`, `Dualwield_Melee_Attack_Chop/Slice/Stab`, `1H_Ranged_*`, `2H_Ranged_*`, `Block`, `Block_Attack`, `Block_Hit`, `Dodge_Forward/Backward/Left/Right`, `Spellcast_Long/Raise/Shoot`, `Throw`, `Hit_A/B`, `Death_A/B`, `Running_A/B`, strafes, jumps [measured]. |
| Outfit variants | Each character is already split into separately skinned meshes: `<Name>_Head`, `_Body`, `_ArmLeft`, `_ArmRight`, `_LegLeft`, `_LegRight`, plus `_Hat` or `_Helmet`, `_Cape`, and for the hooded rogue `Rogue_Head_Hooded` [measured]. Parts from any character on the rig can be mixed, and a new head or hat is one small mesh. Colour variants are a swap of a 128 to 1024 px gradient atlas, which the build could generate from a palette [inferred]. The Extra tier ships 3 ready-made alternative textures per character [source]. |

Caveats. (a) Adventurers 2.0 was "updated to be compatible with" the animation pack [source]; I measured 1.0. Whether 2.0 renamed bones is unverified, so take 2.0 from itch.io and check before mixing with 1.0 files [inferred]. (b) In the 1.0 GLBs about 1.97 MB of each 3.6 MB file is the JSON chunk, almost all of it animation channel definitions for 76 clips [measured]; ship the meshes without clips and one shared clip file [inferred]. (c) "it might not look good on other characters" is the author's own warning about using the clips on non-KayKit bodies [source].

#### 2.1.1 The paid KayKit characters, for the outfit shop later

All CC0, all "compatible with other current KayKit asset packs", all with `.blend` sources [source]. Not free, so they are not candidates below, but at about $13 to $20 a set they are the cheapest way to triple the wardrobe on the same rig.

- Series 4 (https://kaylousberg.itch.io/kaykit-series-4, 41 MB): Orc Raider, Driver and car, Monster Costume, Werewolf (human and wolf), Animatronic (two), Action Figure, Space Ranger, Ninja, Survivalist, Paladin, Clown, Robots (two).
- Series 5 (https://kaylousberg.itch.io/kaykit-series-5, 42 MB): Combat Mech, Superhero, Black Knight, Vampire, Witch, Helpers (two), Frost Golem, Caveman, Clanker, Protagonists (two), Hiker, Tiefling.
- Series 6 (https://kaylousberg.itch.io/kaykit-series-6, 39 MB): Lorekeeper, Orc Brute, **Cleric**, Monstrosity (Rig_Large), Plant Warrior, Toy Soldier, 4-GTN (two), Hoarder, Avian Swordsman, **Marksman**, Magical Girls, Farmers (two).
- No plague doctor, miner or gunslinger is named in any of the three [source].

### 2.2 Quaternius: the Universal family (2025 to 2026), and the licence split

| Pack | Page | Licence on the page | Free ("Standard") tier | Paid tier |
| --- | --- | --- | --- | --- |
| Universal Base Characters (Aug 2025) | https://quaternius.com/packs/universalbasecharacters.html ; https://quaternius.itch.io/universal-base-characters | CC0 | "2 base models and 5 hairstyles", zip 122 MB | Source, $19.99: all base models (page says 6 in one place, 8 in another), 20 hairstyles, `.blend`, Unreal, Unity and Godot projects with skin, eye and hair shaders, 600 MB |
| Modular Character Outfits - Fantasy (Nov 2025, v2.1 5 Jul 2026) | https://quaternius.com/packs/modularcharacteroutfitsfantasy.html ; https://quaternius.itch.io/modular-character-outfits-fantasy | CC0 | "Ranger and Peasant models completely for free", zip 280 MB | Source, $20: "All outfits", 12 outfits, male and female, 3 colour textures each, `.blend`, 724 MB. Parts counted as 62 in the text and 82 in an image caption |
| Universal Animation Library (Mar 2025, v3.0 16 Jun 2026) | https://quaternius.com/packs/universalanimationlibrary.html ; https://quaternius.itch.io/universal-animation-library | CC0 | "45 completely free animations", 15 MB | Pro $9.99: all 120+ in FBX and GLB, 41 MB. Source $14.99: adds `.blend`, 46 MB |
| Universal Animation Library 2 (v2.2 28 Sep 2026) | https://quaternius.itch.io/universal-animation-library-2 | CC0 | 42 free animations (36 are named on the page), 17 MB | Source $14.99: "110+" of "130+", 50 MB |
| Characters - Fantasy Races (Nov 2026) | https://quaternius.com/packs/charactersfantasyraces.html ; https://quaternius.itch.io/characters-fantasy-races | **QAL** | "A portion of the kit", 93 MB | Source $20: all 5 races, 12 models, 263 MB |
| Bestiary - Dungeon Monsters Kit (Aug 2026, v1.1 29 Aug 2026) | https://quaternius.com/packs/bestiarydungeonmonsterskit.html ; https://quaternius.itch.io/bestiary-dungeon-monsters-kit | **QAL** | "A portion of the kit", 45 MB | Source $20: 7 monsters with weapons, 3 colours each, 178 MB |

All rows [source]. Common wording on every page: "Free to use in personal, educational and commercial projects." Formats ".FBX and .glTF" (the two QAL packs say ".FBX and .GLB"), `.blend` in Source. Patreon gives claim credits at 1.5 times the pledge ($10, $20, $50 tiers).

- **Skeleton.** The pages say only "Humanoid Rig compatible with retargeting in any engine" and "Compatible with the Universal Animation Library" [source]. UAL's changelog for v2.0 (23 Jan 2026) says the rig got a "new naming scheme", "Same as modular outfits / base chars" [source]. A developer who built a browser character system from these packs reports "the same 65-joint UE5-style skeleton, the same joint names, the same bind poses" across Universal Base Characters, Modular Character Outfits and both animation libraries: root, pelvis, spine to head, mirrored arms with fifteen finger joints a side, mirrored legs; 262 clips in the two libraries together [secondary: https://app.cinevva.com/blog/2026-05-10-open-world-browser-part-25-universal-characters]. I did not read the bone names first-hand.
- **Triangles and textures.** Base characters "Average 13k triangle count" [source]. Outfit part counts are not stated. The same developer measured about 147 MB on disk for bases, outfits and both libraries "using raw 2K PNG textures and uncompressed animation glbs", and estimated about 30 MB after KTX2 and a glTF Transform pass [secondary].
- **Outfit variants, by design.** Outfits are body, arms, legs and feet parts plus accessories (pauldrons and a hood are named), bound by bone name onto the base skeleton; attaching an outfit body hides the base body, other slots stack; hair is a skinned mesh; one mixer drives everything [secondary]. Heads come from the base pack ("Works with Universal Base Character heads, and you can use your own") [source]. Each outfit has 3 colour textures and male and female fits [source].
- **Outfit names.** The pages never list the twelve. Named in passing: Ranger, Peasant (free), `Male_Noble`, `Male_Wizard` (changelog), and the tags "knight" and "peasant" [source]. The other seven are unknown until the zip is opened.
- **The licence split.** QAL v1.0, quoted: "You can use these assets, free of charge, in personal, educational, and commercial games and other projects, with no credit required. You just can't resell or redistribute the assets themselves as assets." Section 3(a): "You may not extract, repackage, sublicense, sell, or otherwise redistribute the Assets (in original or modified form) as a standalone asset, asset pack, stock file, template, or similar product, whether for free or for payment ... It does not restrict distributing a completed Product that merely incorporates the Assets". Section 7: "Changes will not apply retroactively to Assets you've already obtained under an earlier version" [source: https://quaternius.com/license.html]. Reading: a public git repo holding the raw `.glb` or `.blend` is free redistribution of the assets, so **QAL packs must stay out of the repo**; shipping them inside the built game is allowed [inferred]. The CC0 packs have no such limit, paid tier included (CC0 is a public-domain dedication [memory]), though republishing a paid Source zip would be against the author's evident wishes [inferred]. Fantasy Races is not yet fitted to the outfits: the page says the outfits "will be updated to work with these very soon" [source].
- **Download.** itch.io "Name your own price" for Standard [source]. The site's "Just give me the Download" button opens the same itch.io box [measured: page markup].

### 2.3 Quaternius: the older CC0 packs (2018 to 2024), each on its own rig

All CC0 on their pages, with a `License.txt` in each Drive folder [source, measured]. Download is a public Google Drive folder, no account in principle; today single-file downloads answered "Quota exceeded", so a signed-in Google account or a retry may be needed [measured]. Formats are FBX, OBJ, Blend and (for most) glTF as single `.gltf` files with embedded buffers. Triangle counts are not stated on any of these pages and I could not measure them; the `.gltf` sizes below include embedded clips.

| Pack | Page and Drive folder | What is in it | Rig and clips |
| --- | --- | --- | --- |
| RPG Character Pack (Nov 2020) | https://quaternius.com/packs/rpgcharacters.html ; https://drive.google.com/drive/folders/1MIRQXLfTd21HMI5rwOb6Xy0rv0xv1m8b | Cleric, Monk, Ranger, Rogue, Warrior, Wizard; weapons Cleric_Staff, Ranger_Bow, Ranger_Arrow, Rogue_Dagger, Warrior_Sword, Wizard_Staff; one texture PNG per character (Cleric 770 KB, Monk 714 KB); `.gltf` 2.4 to 3.1 MB each [measured] | "rigged, animated and textured" [source]. A separate "Humanoid Rig Versions" folder holds clip-free FBX (152 to 285 KB) for engine retargeting [measured]. Clip names not read. |
| Ultimate Animated Character Pack (Nov 2019) | https://quaternius.com/packs/ultimatedanimatedcharacter.html ; https://drive.google.com/drive/folders/1sNi1AfenfPRrvRt5yfaj5QMMd6KKcUJ5 | 50 files: BaseCharacter, BlueSoldier M/F, Casual (7), Chef M/F, Cow, **Cowboy M/F** (+Cowboy_Hair), Doctor (4), Elf, Goblin M/F, Kimono M/F, **Knight_Golden M/F, Knight_Male, Ninja M/F, Ninja_Male_Hair, Ninja_Sand M/F**, OldClassy M/F, Pirate M/F, Pug, Soldier M/F, Suit M/F, **Viking M/F**, VikingHelmet, **Witch, Wizard, Worker M/F** (no zombie here; zombies are in their own packs); `.gltf` 1.5 to 2.2 MB each; no texture folder [measured] | One body plan throughout [inferred from BaseCharacter and equal file sizes]. A third-party catalogue reports 23 joints and 17 clips for a file from this family ("Casual Female") [secondary: https://app.cinevva.com/game-assets/free-3d-character-models]. |
| Ultimate Modular Men (Feb 2022) | https://quaternius.com/packs/ultimatemodularcharacters.html ; https://drive.google.com/drive/folders/1USAAquX2JJWuA2m6zol0KUkFe3UkZ8zX | Adventurer, Beach, Casual_2, Casual_Hoodie, Farmer, King, Punk, SpaceSuit, Suit, Swat, **Worker**; a Weapons folder; `How To Use.txt` [measured] | "11 Different characters with 24 animations", each "divided into 4 models that can be swapped" [source]. One shared `Animations.fbx` (7.3 MB) and "Separate Skeletal Meshes" per character, plus a "Humanoid Rig" folder [measured]. glTF for whole characters only. |
| Ultimate Modular Women (Apr 2022) | https://quaternius.com/packs/ultimatemodularwomen.html ; https://drive.google.com/drive/folders/1720N9IGyQHXYvtvZJzazhxtTTlz-y2Vf | Adventurer, Casual, Formal, Medieval, Punk, SciFi, Soldier, Suit, Witch, Worker; Gun.fbx, Sword.fbx [measured] | Same structure, its own `Animations.fbx` (7.3 MB) [measured]. |
| Zombie Apocalypse Kit (Mar 2024) | https://quaternius.com/packs/zombieapocalypsekit.html ; https://drive.google.com/drive/folders/1mWP6sCHun7OUMHQeDNZLrXTteXlzWg_t | Characters Lis, Matt, Sam, Shaun (each also as `_SingleWeapon`), GermanShepherd, Pug; Zombie_Basic, Zombie_Chubby, Zombie_Arm, Zombie_Ribcage; `.gltf` 1.6 to 2.9 MB (Ribcage 433 KB) [measured] | "4 Playable characters, 20 animations each, 4 enemies" [source]. |
| Animated Knight Pack | https://quaternius.com/packs/knightcharacter.html ; https://drive.google.com/drive/folders/1QVyfCJkq70mAwMIh1cGq1xfHp2LN5GmK | KnightCharacter, Helmet1 to 3, ShoulderPads, Sword, ShortSword, Katana, Club; FBX, OBJ, Blend only [measured] | Own rig. |
| Modular Weapons Pack; Animated Guns Pack; Fantasy Props MegaKit | `/packs/medievalweapons.html` (24 models), `/packs/animatedguns.html` (6), `/packs/fantasypropsmegakit.html` (211) | Weapons to hang on any rig's hand bone | Static. All CC0 [source]. |

Using these as class looks means either keeping each pack's own baked clips (so no shared library) or re-skinning the mesh to the house skeleton in Blender; `asset_pipeline_blender.md` section 4 covers that cost [repo, inferred].

### 2.4 Kenney

All CC0: "all game assets ... are public domain licensed (CC0)" [repo: earlier notes, from https://kenney.nl/support]. The asset pages carry almost no description, so contents below are thin.

- Mini Characters, https://kenney.nl/assets/mini-characters : 40 assets, "Animated", version 2.0, released 17 Jul 2024, updated 7 Nov 2026 [source]. Version 1.0 was "12 characters, each includes 32 animations", zip 2.4 MB [snippet: OpenGameArt listing]. A catalogue that inspected them lists skinned skeletons for "Character Soldier, Employee, Gamer, Human" and "Female and Male A to F", 25 to 32 clips each [secondary: Cinevva catalogue].
- Blocky Characters, https://kenney.nl/assets/blocky-characters : 20 assets, version 2.0, updated 10 Jun 2025 [source]. "Node-based rigs (separate moving parts)", characters A to R [secondary]. That is the structure the game's own figures already have [repo].
- Animated Characters Protagonists, Retro, Survivors: 10 assets each; Protagonists tagged skater, cyborg, criminal, adventurer; version 1.2 updated 30 Nov 2026 [source].
- Graveyard Kit, https://kenney.nl/assets/graveyard-kit : 90 assets, "Animated", version 5.0 [source]; its Zombie, Ghost, Keeper, Skeleton and Vampire are node-based rigs [secondary].

Verdict: modern civilians and blocky figures, not fantasy classes. Useful for enemies (zombie, skeleton, ghost) and as proof that node-rigged CC0 figures exist, not for the nine classes [inferred]. Direct zip download with no account [memory].

### 2.5 Sketchfab: one-off CC-BY models

Facts below are from Sketchfab's data API for each model [source]. "Faces" is Sketchfab's `faceCount`. Download needs a free Sketchfab account, and downloadable models are offered in the uploaded format plus auto-converted glTF, GLB and USDZ [memory]. Each is on its own rig with no link to any animation library; the listing was filtered to `rigged=true`, but rig quality and bone names are unknown until opened. Licence text returned for every CC-BY item: "Author must be credited. Commercial use is allowed.", http://creativecommons.org/licenses/by/4.0/ . The site is full of franchise rips and download-bait spam under the same licence label, so every candidate needs its description read; the ones kept here describe themselves as original.

Kept candidates are listed in the per-class tables and in section 7 (attribution lines). Not kept: see section 8.

### 2.6 Mixamo (Adobe): usable, must stay out of the repo

Free with an Adobe ID, royalty-free for commercial games, auto-rigger and library for bipeds only; not allowed: "Any type of free distribution of character or animation raw files" [snippet: Adobe community FAQ, https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/m-p/13234775 ; the official FAQ refused a read on 20 November, repo]. A July 2026 guide says the site is up and the auto-rigger works [snippet]. Its stock characters are higher-poly, textured game characters (Paladin, Erika Archer, Arissa, Ganfaul, Maria, Vanguard, Brute, Mutant, Warrok and others) on the `mixamorig:` skeleton of about 65 bones, FBX, account required [memory]. They do not fit the RuneScape-like brief and cannot be committed, so none is shortlisted. Its real use here is the auto-rigger: any un-rigged or badly rigged CC-BY single from 2.5 can be given the Mixamo skeleton, and Mixamo's clip library then drives it [inferred]. Quaternius says its library is "Compatible with other common rigs (Mixamo for example)" [source], meaning by retargeting.

### 2.7 Unity Asset Store free packs: usable, must stay out of the repo

- **Lowpoly Medieval Plague Doctor - Free - MEDIEVAL FANTASY SERIES**, Polytope Studio, https://assetstore.unity.com/packages/3d/characters/humanoids/fantasy/lowpoly-medieval-plague-doctor-free-medieval-fantasy-series-176809 : price Free, "Standard Unity Asset Store EULA", licence type "Extension Asset", 62.7 MB, version 1.0, 8 Apr 2023 [source]. "Unity Mechanim and Mixamo compatible" [snippet]. Needs a Unity account and the Unity editor to unpack the `.unitypackage` and export FBX [memory]. The EULA allows use in other engines but "Assets cannot be redistributed as standalone items" and users should not be able to extract the raw files [repo: earlier notes, section 3], which is in tension with a web game serving GLB at plain URLs. Contents, triangle count and textures were not readable.
- Polytope's other packs on the publisher page are paid (modular armours and NPC sets, about EUR 60 to 280); a free "Low Poly Medieval Peasants" pack exists [snippet].
- Synty "Sidekick Modular Characters FREE Starter Pack": 57 Sci-fi Civilian and Fantasy Knights parts and 91 human base parts, free under the standard Unity Asset Store EULA, needs Synty's character creator tool [snippet]. Synty's own licence forbids sharing source files and any generative-AI use [repo: earlier notes]. Out of the repo, and not shortlisted.

### 2.8 Others checked

- **Mesh2Motion**, https://mesh2motion.org/ : free browser auto-rigger and animation library; code MIT, "animations and rigs are licensed under CC0"; rigs for humans, birds, dragons, spiders, kaiju, foxes, horses, **fish and snakes**; "Over 170 animations"; imports GLB, GLTF, DAE, FBX including pre-rigged models; exports GLB or FBX; some human animations come from Quaternius [source]. Assets repo https://github.com/Mesh2Motion/mesh2motion-assets is CC0-1.0 [source]. Worth a look for the eel and for rigging un-rigged singles without an Adobe account [inferred].
- **Poly Pizza**, https://poly.pizza : a search for "plague doctor" returned no plague doctor [source]. It hosts Quaternius models but labels at least one ("Animated Base Character") "Creative Commons Attribution", which conflicts with CC0 at the origin; take files from the origin [source, inferred].
- **Cinevva's catalogue**, https://app.cinevva.com/game-assets/free-3d-character-models : re-hosts CC0 GLBs from Kay Lousberg, Quaternius, Kenney and Polygonal Mind with joint and clip counts checked in Blender (KayKit Knight 76 clips; Quaternius files 7 to 24 clips; Kenney 25 to 32) [source]. A convenience mirror; the originals are the authority.
- **Polygonal Mind 100 Avatars**: CC0 per that catalogue, skinned [secondary]; the project site returned 404, and the set is novelty avatars, not fantasy classes [memory]. Not shortlisted.
- **itch.io one-offs** found by search: "Godot Ready Low Poly Modular Character" by gevonstria, CC BY 4.0, free, 186 KB zip, parts Common, Leather, Iron, Naked shown or hidden, 10 clips (Idle, Walk, Run, Combat idle, walk and run, three one-hand attacks, Death), https://gevonstria.itch.io/godot-ready-low-poly-character [source]. Small, but a real free modular armour-tier example. "Rigged 3D character" by plewr (CC0, `character.glb` 182 kB) and "Low-poly rigged character - CC0" by Barnabe Wild are plain base bodies [snippet].

## 3. Candidates for each class

How to read the tables. "Rig" names the family from section 2: **K** = KayKit Rig_Medium (41 joints, free 161-clip library); **QU** = Quaternius Universal (65 joints, free 87 of 262 clips); **Q19**, **Q20**, **Q22**, **Q24** = an older Quaternius pack's own rig with its own baked clips; **own** = a one-off rig. "Acct" is whether the download needs an account. Class weapons, tools and colours are from `src/06_game.js` lines 578 to 880 and today's looks from `src/05_figures.js` [repo].

### 3.1 Assassin (twin daggers, throwing knives, blink; cyan)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | Masked rogue with cape, twin knives | KayKit Adventurers: **Rogue**, Kay Lousberg | https://kaylousberg.itch.io/kaykit-adventurers | CC0 (quoted in 2.1) | GLB, FBX | about 6.0k whole file; 128 to 1024 px gradient atlas [measured: Rogue_Hooded 1.0] | K | No | itch Free 2.0 12 MB; or GitHub `.../Characters/gltf/Rogue.glb` 3.6 MB | The file already holds `Knife`, `Knife_Offhand`, `Throwable`, two crossbows and `Rogue_Cape` [measured]. Swap head for the hooded one, recolour atlas to cyan, borrow other characters' arms or legs |
| A2 | Leather rogue with dagger | Quaternius RPG Character Pack: **Rogue** | https://quaternius.com/packs/rpgcharacters.html | CC0 | glTF 2.4 MB, FBX, Blend | not stated; one texture PNG | Q20 | No (Drive; may ask for sign-in) | Drive folder in 2.3 | Texture repaint only; six characters share a pack but parts are not modular [inferred] |
| A3 | Ninja, three versions | Quaternius Ultimate Animated Character Pack: **Ninja_Male, Ninja_Female, Ninja_Sand** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 1.7 to 2.1 MB, FBX | not stated; flat material colours, no texture files [measured: no texture folder] | Q19 (about 23 joints [secondary]) | No | Drive folder in 2.3 | 50 bodies on one body plan, so heads and outfits of this pack can be mixed among themselves; colours are material edits [inferred] |
| A4 | Hooded assassin, cloak, glowing green eyes | "Assassin" by TaKiBeAtZ | https://sketchfab.com/3d-models/assassin-c3e82f7d8b954ac0ae9e265e2bad58ff | CC BY 4.0 | Sketchfab GLB | 4,752 faces, 2,713 vertices; 14 materials, 0 textures, 0 animations | own | Yes | Sketchfab | Colours by material; must be re-skinned to the house rig |

### 3.2 Fighter (greatsword, armour, cape; orange)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | Bare-armed barbarian, fur cape, horned hat | KayKit Adventurers: **Barbarian** | https://kaylousberg.itch.io/kaykit-adventurers | CC0 | GLB, FBX | 6,543 whole file; gradient atlas [measured] | K | No | as A1; `Barbarian.glb` 3.6 MB | Holds `2H_Axe`, `1H_Axe`, `Barbarian_Hat`, `Barbarian_Cape`; take `2H_Sword` from the Knight file (same rig). Clips `2H_Melee_Attack_Chop/Slice/Spin/Stab` exist [measured] |
| F2 | Armoured swordsman, no shield | KayKit Adventurers: **Knight** with `2H_Sword`, helmet off | same | CC0 | GLB, FBX | 6,952 whole file [measured] | K | No | `Knight.glb` 3.7 MB | Helmet, cape and shields are separate meshes to show or hide [measured] |
| F3 | Plate warrior with sword | Quaternius RPG Character Pack: **Warrior** | https://quaternius.com/packs/rpgcharacters.html | CC0 | glTF 2.9 MB, FBX | not stated; texture PNG | Q20 | No | Drive | Repaint |
| F4 | Viking, male or female | Quaternius Ultimate Animated Character Pack: **Viking_Male, Viking_Female, VikingHelmet** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 2.0 MB | not stated; flat colours | Q19 | No | Drive | Helmet on or off; pack-wide part mixing |

### 3.3 Tanker (shield and mace, box helm; gold)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | Helmeted knight with a choice of four shields | KayKit Adventurers: **Knight** | https://kaylousberg.itch.io/kaykit-adventurers | CC0 | GLB, FBX | 6,952 whole file [measured] | K | No | `Knight.glb` 3.7 MB | `Badge_Shield`, `Rectangle_Shield`, `Round_Shield`, `Spike_Shield`, `Knight_Helmet`, `Knight_Cape` in the file; `Block`, `Block_Attack`, `Block_Hit` clips [measured]. No mace in the pack: use Quaternius `Club` or a Modular Weapons Pack mace [inferred] |
| T2 | Gold knight, male or female | Quaternius Ultimate Animated Character Pack: **Knight_Golden_Male, Knight_Golden_Female, Knight_Male** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 1.8 to 2.0 MB | not stated; flat colours | Q19 | No | Drive | Already gold; three knight bodies |
| T3 | Knight with three helmets and shoulder pads | Quaternius **Animated Knight Pack** | https://quaternius.com/packs/knightcharacter.html | CC0 | FBX, OBJ, Blend (no glTF) | not stated | own | No | Drive, KnightCharacter.fbx 2 MB | Helmet1 to 3, ShoulderPads, Club, Sword, ShortSword, Katana as separate files [measured] |
| T4 | Bone-armoured heavy (a darker skin) | KayKit Skeletons: **Skeleton_Warrior** | https://kaylousberg.itch.io/kaykit-skeletons | CC0 | GLB, FBX | 5,934 whole file [measured] | K | No | itch Free 1.1 7.7 MB; GitHub 4.9 MB | Same rig as T1, so its helmet, cloak or whole body is a drop-in "undead knight" outfit [measured: identical joint list] |

### 3.4 Mage (staff, pointed hat, robe; violet)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | Pointed-hat mage with cape | KayKit Adventurers: **Mage** | https://kaylousberg.itch.io/kaykit-adventurers | CC0 | GLB, FBX | 5,683 whole file [measured] | K | No | `Mage.glb` 3.6 MB | Holds `2H_Staff`, `1H_Wand`, `Spellbook`, `Spellbook_open`, `Mage_Hat`, `Mage_Cape`; `Spellcast_Long/Raise/Shoot`, `Spellcasting` clips [measured] |
| M2 | Robed wizard with staff | Quaternius RPG Character Pack: **Wizard** | https://quaternius.com/packs/rpgcharacters.html | CC0 | glTF 3.1 MB | not stated; texture PNG | Q20 | No | Drive | Repaint |
| M3 | Wizard and Witch | Quaternius Ultimate Animated Character Pack: **Wizard, Witch** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 2.0 MB each | not stated; flat colours | Q19 | No | Drive | Two looks on one rig; Ultimate Modular Women adds a 4-part **Witch** (Q22) |
| M4 | Skeleton mage (a lich skin) | KayKit Skeletons: **Skeleton_Mage** | https://kaylousberg.itch.io/kaykit-skeletons | CC0 | GLB, FBX | 4,588 whole file [measured] | K | No | GitHub 4.8 MB | Same rig as M1; `Skeleton_Mage_Hat` is its own mesh [measured] |

Paid on the house rigs: Quaternius `Male_Wizard` outfit (QU, in the $20 Source tier, CC0) [source].

### 3.5 Ranger (longbow, hood, quiver; green)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | KayKit ranger with bow | KayKit Adventurers 2.0: **Ranger** | https://kaylousberg.itch.io/kaykit-adventurers | CC0 | GLB, FBX | not measured (not in the 1.0 repo); pack lists "bow", "arrows", quiver [source] | K | No | itch Free 2.0 12 MB only | As the other KayKit bodies; `2H_Ranged_Aiming/Shoot/Reload` clips in 1.0 files [measured] |
| R2 | **Ranger outfit, free tier** | Quaternius Modular Character Outfits - Fantasy: **Ranger** on a Universal Base Character | https://quaternius.itch.io/modular-character-outfits-fantasy | CC0 | glTF, FBX | base "Average 13k"; outfit parts not stated; 3 colour textures, about 2K [source, secondary] | QU | No | itch Standard 280 MB plus base Standard 122 MB | The designed outfit system: body, arms, legs, feet parts, male and female, 3 colours, any base head and hair [source, secondary] |
| R3 | Hooded archer with bow and arrow | Quaternius RPG Character Pack: **Ranger** | https://quaternius.com/packs/rpgcharacters.html | CC0 | glTF 2.8 MB | not stated; texture PNG | Q20 | No | Drive | `Ranger_Bow`, `Ranger_Arrow` separate [measured] |
| R4 | Elf | Quaternius Ultimate Animated Character Pack: **Elf** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 1.7 MB | not stated; flat colours | Q19 | No | Drive | Add a bow from the RPG pack |

### 3.6 Healer, to read as a plague doctor (mace and book, Mend, guardian spirit; azure)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H1 | Very low-poly plague doctor: beak mask, brimmed hat, cloak | "Low Poly Plague Doctor" by **EricTheBlock** | https://sketchfab.com/3d-models/low-poly-plague-doctor-90824454b83044059c15c9cb55ce5e6e | CC BY 4.0, "Author must be credited. Commercial use is allowed." | Sketchfab GLB; tagged blender, rigged | 1,682 faces, 865 vertices; one material, one **10 by 50 pixel** colour texture | own | Yes | Sketchfab | Built for recolouring: five swatches, "skin, primary (cloak and hat), secondary (mask and hat band), tertiary (gloves, shoes, and belt), and glass" [source]. The closest thing found to the RuneScape brief |
| H2 | Hand-painted stylised plague doctor, shaman-like | "Plague Doctor" by **BeardenInc** | https://sketchfab.com/3d-models/plague-doctor-41f7a1dfd6984135b876f334908e3ca4 | CC BY 4.0 | Sketchfab GLB | 6,205 faces, 3,349 vertices; 2 materials, 5 textures; 1 animation; tagged handpainted, lowpoly, mobile, mage, shaman | own | Yes | Sketchfab | Texture repaint; the most characterful of the three |
| H3 | Plain plague doctor, student game lead | "Plague Doctor" by **eosborne** | https://sketchfab.com/3d-models/plague-doctor-2ef9b335d4a54a5fbbf0d7cbf91c32eb | CC BY 4.0 | Sketchfab GLB | 4,782 faces, 2,443 vertices; 2 materials, 0 textures | own | Yes | Sketchfab | Material colours |
| H4 | Plague doctor **built on the house rig** | KayKit **Mage** body, cape and `Spellbook_open`, with a new beak-mask head and flat-brimmed hat | https://kaylousberg.itch.io/kaykit-adventurers | CC0 for the base | GLB | about 5k plus a head of a few hundred triangles [inferred] | K | No | as M1 | The Mage file already carries an open and a closed book, which the Healer holds [measured, repo]. The only new art is one rigid head mesh and a hat, both parented to `head`; H1's mask can be the reference or, with credit, the mesh [inferred] |
| H5 | Unity plague doctor | Polytope Studio, Lowpoly Medieval Plague Doctor - Free | section 2.7 | Standard Unity Asset Store EULA: **usable, must stay out of the repo** | `.unitypackage` | not read | "Mechanim and Mixamo compatible" [snippet] | Yes (Unity) | 62.7 MB | not read |

Non-plague fallbacks on known rigs: Quaternius RPG **Cleric** (with `Cleric_Staff`) and **Monk** (Q20, CC0); Quaternius **Doctor_Male_Old / Young, Doctor_Female_Old / Young** (Q19, CC0, modern doctors); KayKit **Cleric** in the paid Series 6 (K, CC0) [measured, source]. A heavier CC-BY plague doctor with a skeleton exists too: "The plague doctor" by BELAZ, 17,041 faces, 3 textures, FBX, https://sketchfab.com/3d-models/the-plague-doctor-73ea574f446f49ba8018bdea64d59952 [source]; too heavy next to the others.

### 3.7 Enforcer (pistols and shotgun, long dark coat, flat-brimmed hat; crimson; hidden class)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E1 | Cowboy, male or female, hat and hair versions | Quaternius Ultimate Animated Character Pack: **Cowboy_Male, Cowboy_Female, Cowboy_Hair** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 1.8 to 2.0 MB | not stated; flat colours | Q19 | No | Drive | Recolour to dark coat and crimson; no long coat, so coat skirts would be added [inferred] |
| E2 | Survivors with guns | Quaternius Zombie Apocalypse Kit: **Matt, Sam, Shaun, Lis** | https://quaternius.com/packs/zombieapocalypsekit.html | CC0 | glTF 2.7 to 2.9 MB (`_SingleWeapon` 1.7 to 1.9 MB) | not stated; "Textured" [source] | Q24 | No | Drive | "20 animations each" [source]; the only free set with gun handling baked in. Modern clothes |
| E3 | Low-poly outlaw with 12 clips | "Lou, the Outlaw (Low-Poly)" by **quem_Artur** | https://sketchfab.com/models/d39f1ea1e1dd4737af63e29b5fabe841 | CC BY 4.0 | Sketchfab GLB | 2,516 faces; 12 animations | own | Yes | Sketchfab | Repaint. Also "Low poly Cowboy Mercenary" by bigrad1, 3,034 faces, CC BY 4.0, https://sketchfab.com/models/cb56d05815164554be9d5dfecf780d22 |
| E4 | Fantasy gunslinger on the house rig | KayKit **Rogue** holding the two crossbows already in its file, cape as coat | https://kaylousberg.itch.io/kaykit-adventurers | CC0 | GLB | about 6k [measured] | K | No | as A1 | `1H_Crossbow`, `2H_Crossbow` meshes and `1H_Ranged_Aiming/Shoot/Reload`, `2H_Ranged_*` clips are in the file [measured]; swap crossbows for pistols and a shotgun from Quaternius' gun packs (CC0), add a brimmed hat mesh [inferred] |

Paid on the house rig: KayKit **Marksman** (Series 6) [source]; its look was not described.

### 3.8 Sapper (sledgehammer, charges, hard hat with lamp, padded vest; hazard yellow; hidden class)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | Construction worker, male or female | Quaternius Ultimate Animated Character Pack: **Worker_Male, Worker_Female** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 1.7 to 1.9 MB | not stated; flat colours | Q19 | No | Drive | Hazard recolour; add charges and a sledgehammer |
| S2 | Worker in four swappable parts | Quaternius **Ultimate Modular Men: Worker** and **Ultimate Modular Women: Worker** | https://quaternius.com/packs/ultimatemodularcharacters.html ; https://quaternius.com/packs/ultimatemodularwomen.html | CC0 | glTF (whole), FBX (parts) | not stated; untextured (page icon) [source] | Q22 | No | Drive | "divided into 4 models that can be swapped" with ten other characters of the pack; 24 shared clips [source] |
| S3 | Stylised dwarf miner with 4 clips | "Miner" by **Mateus Schwaab (Mehrus)** | https://sketchfab.com/models/e7e6abeac3b0442b8e7851c542806175 | CC BY 4.0 | Sketchfab GLB | 3,482 faces; 4 animations | own | Yes | Sketchfab | Repaint. Heavier alternative: "Miner" by Timsblends, 11,090 faces, 7 animations, CC BY 4.0, https://sketchfab.com/models/d22a4eb8788d4af887061ce64746c8d9 |
| S4 | Sapper on the house rig | KayKit **Barbarian** body (broad, bare arms) with a hard-hat-and-lamp mesh, vest recolour, and a hammer | https://kaylousberg.itch.io/kaykit-adventurers | CC0 | GLB | about 6k [measured] | K | No | as F1 | Uses `2H_Melee_Attack_Chop/Slice` clips; the hat is one rigid mesh [inferred]. The ready-made version is KayKit **Engineer**, paid Extra tier ($3.97 to $7.95), CC0 [source] |

### 3.9 Riftwalker (rifts and a short curved blade, hooded long coat with glowing seams, forearm device; magenta; hidden class)

| # | Look | Pack, author | Page | Licence | Format | Triangles, texture | Rig | Acct | Download, size | Variants |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V1 | Hooded rogue with cape | KayKit Adventurers: **Rogue_Hooded** | https://kaylousberg.itch.io/kaykit-adventurers | CC0 | GLB, FBX | 6,035 whole file [measured] | K | No | `Rogue_Hooded.glb` 3.6 MB | Magenta atlas; the alpha-as-glow convention of the game's vertex colours could carry the seams if the atlas gains an emissive row [repo, inferred] |
| V2 | Hooded figure with glowing eyes | "Assassin" by TaKiBeAtZ (A4) | https://sketchfab.com/3d-models/assassin-c3e82f7d8b954ac0ae9e265e2bad58ff | CC BY 4.0 | Sketchfab GLB | 4,752 faces; 14 materials | own | Yes | Sketchfab | The only found model with a glow motif; use for one of Assassin or Riftwalker, not both |
| V3 | Desert-wrapped ninja | Quaternius Ultimate Animated Character Pack: **Ninja_Sand, Ninja_Sand_Female** | https://quaternius.com/packs/ultimatedanimatedcharacter.html | CC0 | glTF 1.7 to 2.0 MB | not stated; flat colours | Q19 | No | Drive | Recolour |
| V4 | Modern hooded or sci-fi traveller | Quaternius Ultimate Modular Men: **Casual_Hoodie**; Ultimate Modular Women: **SciFi** | pages in S2 | CC0 | glTF, FBX | not stated | Q22 | No | Drive | 4-part swaps; suits a "from elsewhere" reading |

Nothing free has the forearm device or seam glow; both are additions [inferred]. On QU, a hood accessory exists in the outfits pack [secondary] but which tier holds it is unknown.

## 4. Can the same sources cover the enemies?

Game enemies: Husk, Brute, Spitter, The Ossuary Warden (cave); Rat, Brood Mother, Drowned, Bloater, Eel, Siren, Drain Grabber, Old Sluicejaw the crocodile (sewer); Spore Puffer, Root Crawler, Wailcap, Lurkcap and others, and The Pale Mother (grove) [repo: `src/06_game.js`, grove sources].

| Enemy | Candidate | Licence | Rig | Notes |
| --- | --- | --- | --- | --- |
| Husk, Drowned | KayKit **Skeleton_Minion, Skeleton_Rogue, Skeleton_Warrior, Skeleton_Mage** (4.6k to 5.9k triangles whole file) | CC0 | K, identical joints to the adventurers [measured] | One clip library for players and humanoid enemies. Special skeleton clips exist in the animation pack [source] |
| Husk, Drowned, Bloater | Quaternius **Zombie_Basic, Zombie_Chubby, Zombie_Arm, Zombie_Ribcage**; Animated Zombie Pack | CC0 | Q24, own | Chubby reads as a bloater [inferred]. UAL 2 has `ZOMBIE_WALK_FWD`, `ZOMBIE_SCRATCH` free for QU bodies [source] |
| Brute | Quaternius Ultimate Monsters "Big": **Orc, Orc_Skull, Yeti, Demon, BlueDemon** (`.gltf` about 1.2 MB each) | CC0 | own, per monster, clips baked | Paid same-rig options: KayKit Skeleton Golem (Skeletons Extra), Barbarian_Large, Orc Brute, Frost Golem, Monstrosity (Rig_Large) [source] |
| Humanoid monsters with weapons | Quaternius **Bestiary - Dungeon Monsters Kit** (7 monsters, one named: Lycan; tags goblin, skeleton, demon, boss) | **QAL, out of the repo** | QU-compatible ("Compatible with the Universal Animation Library"), no animations included [source] | The only monsters that share a player rig for free, but under the new licence |
| Rat | Quaternius Easy Enemy Pack: **Rat** (FBX 1.1 MB; also Snake, Spider, Frog, Wasp) | CC0 | own, animated; FBX, OBJ, Blend only [measured] | https://quaternius.com/packs/easyenemy.html . CC-BY alternatives on Sketchfab: "Rat" by Artise1, 1,892 faces, 4 animations, "made as an enemy type"; "Rat" by Mateus Schwaab, 3,602 faces, 4 animations; "Rat Multi Animations (Textured)" by Kim.David.Hauser, 4,108 faces, 12 animations [source] |
| Eel | Nothing rigged and free. Quaternius **Snake, Snake_angry** (Easy Enemy), **Shark**, **Fish1 to 3** (Animated Fish Pack, FBX only); Mesh2Motion's CC0 snake and fish rigs for a hand-made tube | CC0 | own | Sketchfab eels found were static, voxel, or under Sketchfab's "Free Standard" licence [source]. A procedural bone chain remains the better answer, as the earlier notes argued [repo] |
| Crocodile boss | "Stylized low poly Crocodile" by **Duc Tran**, 3,354 faces, 1,808 vertices, 1 material, 1 hand-painted texture, **3 animations** | CC BY 4.0 | own | https://sketchfab.com/3d-models/stylized-low-poly-crocodile-c23a11c350d44a4596af9d61f1675e05 [source]. A usable mesh; three clips are nowhere near the boss's moveset (roll, perch, tail), so it would be a skin over code-driven bones [repo, inferred]. Also "Low Poly Gator" by armasyll, 380 faces, CC BY 4.0, static |
| Mushroom creatures | Quaternius Ultimate Monsters: **MushroomKing** (Big, `.gltf` 1.2 MB), **Mushnub, Mushnub_Evolved** (Blob, 129 and 240 KB); Cute Animated Monsters: **Mushroom** (404 KB) | CC0 | own, animated | Four mushroom bodies in two sizes from one author [measured]. CC-BY: "Spike Mushroom" by rubinoffalan, 1,013 faces, 11 animations; "Mushroom Boss - game ready with animations" by iamjohnhult, 11,598 faces, 4 animations (a Pale Mother stand-in) [source]. Paid KayKit "Plant Warrior" is on rig K |
| Ghostly things (Siren, guardian spirit) | Quaternius Ultimate Monsters "Flying": **Ghost, Ghost_Skull**; Kenney Graveyard Kit ghost | CC0 | own; Kenney node-based | [measured, secondary] |
| Brood Mother, Spitter | Quaternius Easy Enemy **Spider**; Ultimate Monsters **Squidle, Glub, Hywirl** | CC0 | own | Loose fits [inferred] |
| Drain Grabber (wall arm), The Ossuary Warden, The Pale Mother | Nothing | | | Bespoke bodies; keep procedural or commission [inferred] |

Summary: humanoid enemies are well covered on the same rig as the players (KayKit skeletons free; QAL bestiary out of repo). Rats and mushrooms are covered by CC0 one-offs with their own clips. Eel, crocodile and the three bespoke bodies are not covered by any stock moveset.

## 5. Modular character systems that suit an outfit shop

| System | Licence | What an "outfit" is | Parts and colours | Rig and clips | Cost | Fit |
| --- | --- | --- | --- | --- | --- | --- |
| **Quaternius Universal Base Characters + Modular Character Outfits - Fantasy** | CC0 | A set of skinned parts (body, arms, legs, feet, accessories) bound by bone name to a base body with its own head and hair [source, secondary] | 12 outfits, 62 (or 82) parts, male and female, 3 colours each; 6 to 8 bases, 20 hairstyles, skin and eye colour in shaders [source] | QU, 65 joints; 262 clips [secondary, source] | Free: 2 bases, 5 hairstyles, Ranger and Peasant outfits, 87 clips. Everything: $20 + $20 + $10 to $15 + $15 | The only free system designed as a wardrobe, and proven in a three.js browser build [secondary]. Heavier: 13k triangles, 2K textures, fingers. Mix-and-match per slot gives a shop with slots, not only whole skins |
| **KayKit characters** | CC0 | Any combination of the six rigid body meshes plus hat, helmet, hood, cape, and a gradient atlas [measured] | Free: 5 adventurers and 4 skeletons, 9 heads and bodies to mix; Extra: 3 alternative textures each; Series 4 to 6: 43 more characters [source] | K, 41 joints (23 deforming); 161 free clips [measured, source] | Free; $4 to $8 for Extra; $13 to $20 a series | Lightest by far and closest to the game's present segmented figures [repo]. A new outfit is a few small rigid meshes and a tiny texture, cheap to author or commission. Characters are whole designs, so cross-mixing may look patchy [inferred] |
| Quaternius Ultimate Modular Men and Women | CC0 | 4 swappable models per character [source] | 11 men, 10 women; untextured | Q22; 24 clips per pack in one `Animations.fbx` [source, measured] | Free | Mostly modern clothes (Suit, Swat, Punk, Worker, SciFi) with Adventurer, King, Medieval, Witch. Good for the Sapper and Enforcer, not for a fantasy roster |
| Quaternius Ultimate Animated Character Pack | CC0 | Whole bodies on one body plan [measured, inferred] | 50 bodies, male and female pairs | Q19, about 23 joints, about 17 clips [secondary] | Free | Whole-skin swaps only; the widest free costume list (cowboy, ninja, knight, viking, wizard, witch, worker, pirate, doctor) |
| gevonstria's Godot modular character | CC BY 4.0 | Meshes shown or hidden: Common, Leather, Iron, Naked [source] | 4 tiers | own; 10 clips | Free | A tiny worked example of armour tiers |
| Synty Sidekick (free starter) | Unity EULA and Synty EULA: out of the repo, no AI use [snippet, repo] | Parts assembled by Synty's tool | 57 + 91 parts | Synty rig | Free starter, paid packs | Not recommended: licence terms conflict with an open web build and an agent-driven pipeline [inferred] |
| Mixamo + own meshes | Raw files out of the repo [snippet] | Any mesh auto-rigged to the Mixamo skeleton | n/a | `mixamorig:`; large clip library | Free | A fallback rig for one-off CC-BY meshes, not a wardrobe [inferred] |

Technical notes for the choice [inferred unless marked]:

- The game's renderer is WebGL2 (`src/02_gl.js:338`) [repo]. WebGL2 guarantees only 256 vertex uniform vectors [memory], so 65 joints as 4x4 matrices (260 vectors) does not fit the guaranteed minimum; QU needs a bone-matrix texture or 3x4 packing (195). KayKit's 41 joints fit either way (164 or 123), and only its 23 deforming joints need uploading.
- KayKit meshes are rigid per part (each mesh hangs on one or two bones), close to how `makeFigure` builds a body from `Nd` nodes today [repo, measured]. The existing code-posed animation could drive a KayKit skeleton directly, which keeps determinism for tests and co-op, with library clips blended in later. QU bodies are continuously skinned and want real clips.
- One skeleton for players and humanoid enemies halves the animation payload; KayKit gives that for free (skeleton enemies), QU gives it only through the QAL bestiary.
- Style: KayKit is toy-like and chunky; the 2019 to 2020 Quaternius packs are flat-shaded low-poly nearer to old RuneScape; QU is a cleaner, more modern stylised human. Mixing families in one scene will show. Pick the family first, then fill gaps by kit-bashing on its rig rather than importing off-rig singles.
- Texture budget: KayKit's atlas at 128 px is a few kilobytes and could even be generated in code, which keeps the single-HTML build possible; QU's 2K sets do not.

## 6. Gaps: where nothing free fits

1. **Plague doctor.** No CC0 model found on any readable source (Quaternius, KayKit, Kenney, Poly Pizza). Three original CC-BY ones exist on Sketchfab (H1 to H3), all on unknown one-off rigs with at most one clip, so each needs re-skinning to the house skeleton. The free Unity one cannot go in the repo and its contents were unreadable. The cheapest clean route is H4: a new beak-mask head and hat on a house-rig robe.
2. **Enforcer as designed** (long dark coat, flat-brimmed hat, two pistols and a shotgun): only cowboys on the 2019 Quaternius rig and modern survivors; nothing on K or QU for free. Pistol and shotgun clips exist only in the Zombie Apocalypse Kit's own rig and in UAL ("combat and gun" [source]).
3. **Sapper as designed** (hard hat with lamp, charges on a vest): workers exist on Q19 and Q22 only; the KayKit Engineer is paid. No free sledgehammer or two-handed hammer mesh was confirmed; Quaternius' Modular Weapons Pack and Fantasy Props MegaKit contents were not listed.
4. **Riftwalker**: no model has glowing seams or a forearm device. A hooded base plus new emissive detail.
5. **Mace** for Tanker and Healer: not in the KayKit free list [measured: 1.0 asset names]; `Club` in the Quaternius knight pack is the nearest confirmed.
6. **Female and body-type variants on rig K**: the free KayKit adventurers come in one build each. QU and Q19 have male and female pairs.
7. **Crocodile boss, eel, Drain Grabber, Warden, Pale Mother**: no stock rig or moveset (section 4).
8. **Measurements not obtained.** Triangle counts for every Quaternius pack except the base characters (pages do not state them and Drive refused file reads); bone names of the QU rig first-hand; contents of the free "portion" of the two QAL packs; the names of ten of the twelve fantasy outfits; whether KayKit 2.0 kept 1.0's bone names; Kenney pack contents; rig quality of every Sketchfab single.
9. **Sources not surveyed** because they refused reads: OpenGameArt (which hosts Quaternius' RPG pack and a "modular rpg characters" entry [snippet]) and itch.io's CC0 tag listings. There may be more CC0 packs there.
10. **No human has judged any of this on screen.** Every "fits the brief" above is from descriptions, tags and file lists, not from looking at renders.

## 7. Attribution lines to carry if a CC-BY model is used

Format: title, link, author, licence. All CC BY 4.0, http://creativecommons.org/licenses/by/4.0/ [source: Sketchfab API licence fields].

- "Low Poly Plague Doctor" (https://sketchfab.com/3d-models/low-poly-plague-doctor-90824454b83044059c15c9cb55ce5e6e) by EricTheBlock (https://sketchfab.com/erictheblock), CC BY 4.0.
- "Plague Doctor" (https://sketchfab.com/3d-models/plague-doctor-41f7a1dfd6984135b876f334908e3ca4) by BeardenInc (https://sketchfab.com/BeardenInc), CC BY 4.0.
- "Plague Doctor" (https://sketchfab.com/3d-models/plague-doctor-2ef9b335d4a54a5fbbf0d7cbf91c32eb) by eosborne (https://sketchfab.com/eosborne), CC BY 4.0.
- "The plague doctor" (https://sketchfab.com/3d-models/the-plague-doctor-73ea574f446f49ba8018bdea64d59952) by BELAZ (https://sketchfab.com/asset_for_games), CC BY 4.0.
- "Assassin" (https://sketchfab.com/3d-models/assassin-c3e82f7d8b954ac0ae9e265e2bad58ff) by TaKiBeAtZ (https://sketchfab.com/TaKiBeAtZ), CC BY 4.0.
- "Stylized low poly Crocodile" (https://sketchfab.com/3d-models/stylized-low-poly-crocodile-c23a11c350d44a4596af9d61f1675e05) by Duc Tran (https://sketchfab.com/anhductran), CC BY 4.0.
- "Lou, the Outlaw (Low-Poly)" by quem_Artur; "Low poly Cowboy Mercenary" by bigrad1; "Miner" by Mateus Schwaab (Mehrus); "Miner" by Timsblends; "Rat" by Artise1; "Rat" by Mateus Schwaab (Mehrus); "Rat Multi Animations (Textured)" by Kim.David.Hauser; "Spike Mushroom" by rubinoffalan; "Mushroom Boss - game ready with animations" by iamjohnhult; "Low Poly Gator" by armasyll: all CC BY 4.0, links in sections 3 and 4. For these the API's slug was not captured, so the links use the id form `https://sketchfab.com/models/<id>`, which redirects to the model page [memory]. Rat, mushroom and gator ids: Artise1 `5deb007a05a946d28ce6403616f9629b`, Schwaab rat `978e06562faa4c95b842d451ed23338c`, Hauser `c344c6ea50aa49a1b0a2719eac8593a0`, rubinoffalan `ae6e49aabfb34296b2287f2b7591ab27`, iamjohnhult `ee611e4925e94a98baa4cfd3d89d3449`, armasyll `63746b213fc641af965ec9969c012c84`.
- "Godot Ready Low Poly Modular Character" by gevonstria (https://gevonstria.itch.io/godot-ready-low-poly-character), CC BY 4.0.

CC0 sources need no credit; KayKit and Quaternius both ask, without requiring it, to be credited or supported [source].

## 8. Excluded, and why

- **Non-commercial licences:** "Dust Viper" gunslinger by JustTheFool (CC BY-NC), "Crocodile low poly" by kenchoo (CC BY-NC), "Clown Rat" (CC BY-NC), "Cayde-6 low poly rig" (CC BY-NC and a franchise character), two eel models (CC BY-NC).
- **Franchise rips and fan models** (whatever their licence label): every "SCP-049" plague doctor (three uploads; one cites CC BY-SA 3.0 against a CC-BY label, and one is ported from a game), "Plague Doctor Crow + recolors" (credits Brawl Stars), the chibi plague doctor "referencing SCP-049", "Plague Doctor Hopper" (a ripped fan-game model, also NC), all "GST" gunslingers, "Corrupted Gunslinger" (Destiny tags), "Assassin's Creed Ezio Auditore", "Black Noir 2", "Old colt/gunslinger_geo brawl stars", the Little Nightmares, Granny, Gears of War and Transformers rats, KOTOR 2, LEGO Rock Raiders, Bendy, Smurfs and Cruelty Squad miners, "LOW POLY Character (rigged)" (tagged with an anime character's name), "Clone Commando".
- **Spam uploads** posing as models ("Download ... For PC").
- **Share-alike:** "Alisha Low Poly 3D Model - Rigged" (CC BY-SA), left out because the brief accepts CC0 and CC-BY only.
- **Sketchfab "Free Standard" licence** items (two eels, two guns): not a Creative Commons licence, terms not read, treated as unclear.
- **Unclear or custom licences forbidding redistribution, and paid:** "PSX Plague Doctor" by Retro Spud ($0.84 to $1.69, custom licence that forbids distributing it, disclosed as "AI Assisted", 256 px texture, works with Mixamo animations); "Modular Knights Character Set" by Quin.GS ($7.50, no formal licence, author comment "only redistribution is not allowed"; 68 parts and 57 clips on one rig, FBX and Blend); "Modular Fantasy PSX Character" by jjsteeple ($10, "not redistribute the model or derivatives", about 80 parts, GLB 1 MB, ExplosiveLLC skeleton); "Low Poly Modular Fantasy Characters" by justcreate3d ($15); every CGTrader, Superhive and RenderHub plague doctor (paid, royalty-free store licences).
- **Synty** (Sidekick and POLYGON): source files may not be shared and AI use is forbidden [repo: earlier notes].
- **Poly Pizza's relabelled copies** of CC0 Quaternius models as CC-BY: use the origin instead.
- **Mixamo stock characters:** allowed commercially but off-style and not committable; kept only as a rigging tool.

## 9. Every download location in one list, for the gallery build

No-account, CC0:

- KayKit Adventurers 1.0 GLBs: `https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/main/addons/kaykit_character_pack_adventures/Characters/gltf/{Knight,Barbarian,Mage,Rogue,Rogue_Hooded}.glb` (3.6 to 3.7 MB each); weapons under `.../Assets/gltf/*.gltf` with `.bin` (3 KB plus 3 to 35 KB each) [measured].
- KayKit Skeletons 1.0 GLBs: `https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0/main/addons/kaykit_character_pack_skeletons/Characters/gltf/{Skeleton_Warrior,Skeleton_Rogue,Skeleton_Mage,Skeleton_Minion}.glb` (4.8 to 4.9 MB each) [measured].
- KayKit current versions (Ranger, 2.0 rig, 161 clips): the three itch.io pages in 2.1.
- Quaternius Universal (Standard zips): the four CC0 itch.io pages in 2.2.
- Quaternius Drive folders: RPG `1MIRQXLfTd21HMI5rwOb6Xy0rv0xv1m8b`; Ultimate Animated Character `1sNi1AfenfPRrvRt5yfaj5QMMd6KKcUJ5` (glTF subfolder `1UNNT0MeVX0O04RGgu8aLkKe3fwB9_t-A`); Ultimate Modular Men `1USAAquX2JJWuA2m6zol0KUkFe3UkZ8zX`; Ultimate Modular Women `1720N9IGyQHXYvtvZJzazhxtTTlz-y2Vf`; Zombie Apocalypse Kit `1mWP6sCHun7OUMHQeDNZLrXTteXlzWg_t`; Ultimate Monsters `18m4KpzpEzhC9wl7jzr6dUc0N8Jozr79C`; Cute Animated Monsters `1zLLO_7ZoWgUsS4uooYnVSErQYRu1VdS0`; Easy Enemy `1VbJIslXPWK-1KybQN6yezZrfJcw608qe`; Animated Monster `102H-oyUM8SGYi1mW0GOgkjEu7xSdaORA`; Knight `1QVyfCJkq70mAwMIh1cGq1xfHp2LN5GmK`; Animated Fish `1SvlOveJJjmhSn-FgCRyojc1T5QHjjGkF`; Ultimate Animated Animals `1uJ3N5HfB7jKTseJUNQr3N4YaN0UuEtHk`; Animated Guns `1ICYTdMXQqhkhrh8Fzjx9D0ozJuONwtC4`; Modular Weapons `1Z6vYiQxY8W73FXuMWzaTQAg9rzbumnOr`. Prefix each with `https://drive.google.com/drive/folders/` [measured: links in each pack page]. Expect a sign-in prompt if the anonymous quota is spent.

Account needed: every Sketchfab model (free account); the Unity plague doctor (Unity account and editor); Mixamo (Adobe ID).

Out of the public repo whatever the route: the two QAL packs, Mixamo files, Unity Asset Store files.
