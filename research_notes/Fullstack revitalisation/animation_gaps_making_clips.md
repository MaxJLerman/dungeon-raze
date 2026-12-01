# Making the missing combat clips for free: tools and terms (as of 1 December 2026)

Research only. Nothing was downloaded, no account was made and no form was filled in. This
continues `combat_animation.md` (section 8 on rigs and retargeting is not repeated here) and
answers one question: what free tools could MAKE the 20 to 40 short clips (0.3 to 1.5 s each)
that the Quaternius library lacks, and under what terms.

The clips wanted: strafes and backpedal, side and back dodges, two-handed greatsword and
sledgehammer attacks, dual-dagger attacks, bow, shotgun, parry, being held, a grapple throw.
The target is the Quaternius universal rig (65 joints, UE5-style names, 30 fps, GLB).

## How to read this file

| Mark | Meaning |
| --- | --- |
| [source] | Read on the linked page this session |
| [snippet] | Seen only in a search result summary; the page was not opened or would not open |
| [memory] | Recalled from before this session. Unverified |
| [inference] | My own reasoning from the above. Not a fact anyone published |

Prices and tiers change often. Every [source] claim was true of the page on 1 December 2026
and no later. Quoted words are the page's own. Where a page was summarised for me by the fetch
tool instead of quoted, the claim is still marked [source] but is worded as a summary.

"Agent use" below means: may an AI agent operate the tool on the owner's behalf. A tool run on
the owner's own machine has no such question. A hosted service's terms may ban it.

## Summary and ranked recommendation

Three findings changed the picture from what memory suggested:

1. **Cascadeur's free tier is no longer usable for this.** It is now "Only non-commercial use"
   and "Export to .casc format only. .fbx and .dae are not available". [source]
2. **NVIDIA released two open models in 2026 that are cleared for commercial use and do not
   touch SMPL or AMASS:** Kimodo (text and key poses to motion, 16 March 2026) and GEM-X
   (phone video to motion, 30 October 2026). Both write motion on the same 77-joint SOMA
   skeleton, so one bone map to the house rig serves both. [source]
3. **Almost every other open model is closed to a commercial game** by the SMPL body model's
   licence or the AMASS dataset's licence, whatever the code's own MIT or Apache label says.
   [source]

Ranked routes for this owner:

| Rank | Route | Owner's time | Licence position | Main risk |
| --- | --- | --- | --- | --- |
| 1 | **Kimodo and GEM-X run at home**, output as SOMA BVH, retargeted once in headless Blender. Kimodo for attacks and anything described in words or key poses; GEM-X for anything the owner can act out in front of a phone (strafes, dodges, backpedal, held, throw) | About a day of agent set-up. The owner must make a Hugging Face account and accept two gated licences himself. One or two evenings of filming. Then review of each clip [inference] | Clean. Code Apache-2.0; weights under the NVIDIA Open Model License: "Models are commercially usable", "NVIDIA claims no ownership rights in outputs". Nothing found that stops the clips going in a public repo. [source] | Hardware. Kimodo wants an NVIDIA card (about 17 GB of video memory, or under 3 GB with the text encoder on the CPU) and names only Linux. Whether the home Linux box has one is not known. GEM-X is one month old and has no documented BVH export |
| 2 | **Scripted key poses in headless Blender on the house rig itself**, starting from the CC0 Quaternius clips where one is close (re-pose the off hand onto a grip, mirror, re-time) and from four to six typed-in poses where none is | No tools to learn: an agent writes poses, the owner looks at screenshots and says what is wrong. Slow per clip: expect several rounds each [inference] | Cleanest of all. The owner's own work on CC0 sources. No account, no terms, no hardware | Quality. No write-up was found of anyone shipping attack animations authored wholly by script, so this is unproven. It is also the finishing step for routes 1 and 3 (pin the feet, IK the off hand, fit to the simulation's lengths), so it is needed anyway |
| 3 | **Uthana on its free credit**, if there is no NVIDIA card. Text-to-motion and video-to-motion, retargeted on their server onto an uploaded rigged character | An hour to sign up and try. The owner signs up; the terms then allow an agent to drive it | Usable. A free account gets a licence that covers commercial use on condition of the credit line "Animation generated with Uthana (uthana.com)". Agents are expressly allowed. A public repo needs a notice passing on their no-model-training condition. Any purchase of any size removes the credit line. [source] | The free allowance is small and its size is stated two ways (5 USD of credit, or 100 seconds a month). Generation is what is billed, so retries eat it |

Also worth one manual try by the owner: **Rokoko Vision** (30 seconds of video a month free,
FBX with a UE5 Manny skeleton preset). Its terms let the user keep his content but do not say
the free tier may be used commercially, and they ban automated access, so an agent cannot run
it. [source]

Ruled out for a commercial game at no cost, though they looked promising: Cascadeur Free,
DeepMotion's free tier, Plask's free tier, Cinevva's free tier, GVHMR, WHAM, TRAM, 4D-Humans,
EasyMocap, MoMask, MDM, T2M-GPT, MotionGPT, Tencent HY-Motion. Reasons are in each section and
gathered in section 6.

Whatever makes the clip, section 8 of `combat_animation.md` still holds: pin the off hand to
the weapon by IK at run time for every two-handed class. No tool below captures a two-handed
grip reliably from one camera. [inference]

## 1. Video to motion, hosted services

A single phone camera cannot see depth, and every service here guesses it. Published general
limits: monocular capture "often fails to handle occlusions of different body parts"; a foot
"that slides through the floor" is the usual fault of a model trained only on position error;
smoothing "can cause motion delay ... especially when the observed motions are very fast".
[snippet] No head-to-head test of these services on weapon swings was found. Expect: fast
swings smeared or late, two hands on one grip drifting apart, feet sliding, and no fingers on
most free tiers. Film at the phone's highest frame rate in bright light, side-on to the swing,
with the whole body in frame. [inference]

| Tool, maker, URL | Free tier | Export and skeleton | Commercial use of free output | Public repo | Agent or automation | Account, platform |
| --- | --- | --- | --- | --- | --- | --- |
| **Rokoko Vision 3.0** inside Rokoko Create. Rokoko. https://www.rokoko.com/products/vision | "Start for free with 30 seconds of processing per month." Single camera only: Vision 3.0 "replaces the previous single-camera version" and the dual-camera feature is being retired. Upload only, webcam recording removed. "Vision 3.0 launches without finger tracking." [source] | Starter exports FBX only; BVH from Basic (10 USD a month billed yearly). "compatible with all major skeletons including UE5 Manny, HIK and Mixamo" [source] | **Not stated.** Terms v2.0.1 (16 July 2026): "You retain all rights to your User Content and are responsible for protecting those rights." Nothing in them names the free tier or commercial use. A third-party listing says the output is "licensed for commercial use" [snippet] | Nothing found against it. The ban on redistribution (5.3) covers "Rokoko Assets", meaning their library, not the user's own captures [source] | **Banned.** 4.4: the user agrees "not to access (or attempt to access) any part of our Services through any automated means". The owner must do it by hand. Rokoko also takes a "perpetual, worldwide, non-exclusive, royalty-free, sublicensable right" over uploads to run and improve the service [source] | Rokoko ID. Web upload, then export "from Rokoko Studio" (desktop). No GPU needed [source] |
| **Move One**. Move AI. https://www.move.ai | A one-time 30 credits that do not expire; Gen 1 costs "1 credit for 1 person animated for 1 second", Gen 2 costs 2. Free videos up to 30 seconds. Free accounts cannot buy more credits without a subscription. Starter is 18 USD a month for 60 credits [source: docs.move.ai/knowledge/move-one-pricing] | FBX, USD, Blender file [snippet] | **Unknown.** The Move One EULA page returned 404. An aggregator says a personal tier is non-commercial [snippet] | Unknown | Unknown | Account. Phone app and web platform [memory] |
| **DeepMotion Animate 3D**. DeepMotion. https://www.deepmotion.com/pricing-animate3d | "Create up to 60 seconds of animations every month no questions asked." [source] | "FBX, BVH, MP4, and GLB formats (GLB only available for custom characters)" [source] | **Forbidden.** "Freemium accounts are available for personal, non-commercial use." "In order to have licensed animation, you must have a premium subscription plan." [source] | No, follows from the above | Not checked | Account. Web |
| **Plask Motion**. Plask. https://plask.ai/pricing | "15 Seconds daily limit", "No subscription required" [source] | "FBX, GLB, BVH Export" on every tier [source] | **Forbidden by the terms as published.** Terms last updated 5 April 2023: "You may only utilize the Service for personal non-commercial use." Prohibited conduct includes "(h) use the Service for any commercial purpose". Only a "Commercial plan" user is granted a commercial licence. The pricing page no longer lists a plan by that name, so the terms may be stale [source] | No | No clause names bots [source] | Account. Web |
| **QuickMagic**. https://www.quickmagic.ai | "QuickMagic offers a free plan for trying AI motion capture." Free plan keeps assets 15 days [source]. 50 "V Coins" a month, about 50 seconds, 30 second clips [snippet]. Its pricing page returned 404 | "Export to FBX, BVH, BIP, C4D, VMD, Mixamo, UE4, UE5.5, UE5.6", availability varying by plan. Estimates "full-body, hand, and facial movement from a single video" [source] | **Unclear.** "Commercial-use rights depend on the plan and on the rights you hold to the uploaded footage." [source] The user agreement was not read | Unknown | Unknown | Account. Web |
| **Autodesk Flow Studio** (was Wonder Studio). Autodesk | A free tier since August 2025 [snippet]. "300 Credits/Month", 720p, 1 GB; AI MoCap costs 10 credits a second on one regional page, so about 30 seconds a month [snippet] | Scenes open "in Autodesk Maya, Blender, Unreal, or Autodesk 3ds Max through USD"; FBX on the free tier not confirmed [snippet] | **Unknown.** autodesk.com refused the read | Unknown | Unknown | Autodesk account. Web |
| **RADiCAL** | radicalmotion.com/pricing now answers with a permanent redirect to Autodesk's Flow Studio page [source]. No announcement of a purchase was found, so what happened is not known | | | | | |
| **Meshcapade** (MoCapade). Meshcapade. https://meshcapade.com | A free tier whose credits refresh daily, 500 a day [snippet: its Notion help page, undated]. meshcapade.com refused the read | SMPL-family bodies; FBX and GLB [memory] | **Unknown.** Meshcapade is the commercial licensor of SMPL [source: SMPL licence page], so its paid output is the lawful way to get SMPL-based motion, but the free tier's terms were not read | Unknown | Unknown | Account. Web |
| **Kinetix**. https://www.kinetix.tech | No creator tool found. The site now presents Kamo-1, a video generation model, and says its animation models were "licensed and integrated ... into Adobe Mixamo" and Unity Muse [source, page dated 18 May 2026] | | | | | |
| **Uthana** video-to-motion | See section 3: same account, same terms. 0.06 USD a second for Video-to-motion 3.0 [source] | | | | | |
| **Viggle PINOC** video mocap | See section 3 | | | | | |
| **Krikey** video-to-animation | Free plan has "20 One-time Credits"; "users on our Pro and Teams plans can export projects as FBX files", so the free plan cannot export a clip [source] | | | | | |

Reading of this table: of the hosted video services only Rokoko and Uthana have terms that
could allow a commercial game on a free account, and Rokoko's do so by silence. [inference]

## 2. Video to motion, open source, run at home

The question for each is not the code's licence but everything the code needs to run.

Two licences close most of this field:

- **SMPL** (the body model nearly all of these fit to): "Any other use, in particular any use
  for commercial purposes, is prohibited", with "incorporation in a commercial product, use in
  a commercial service" given as examples, and the licence "prohibits the use of the Software
  to train methods/algorithms/neural networks/etc. for commercial use of any kind". It does
  not mention output. [source: https://smpl.is.tue.mpg.de/modellicense.html] Running an
  SMPL-based tool to make assets for a game that will be sold is itself a use of the software
  for a commercial purpose, so the careful reading is that the output is not usable.
  [inference]
- **AMASS** (the motion data most are trained on): use is "for the sole purpose of performing
  non-commercial scientific research", and "This license also prohibits the use of the Dataset
  to train methods/algorithms/neural networks/etc. for commercial use of any kind."
  [source: https://amass.is.tue.mpg.de/license.html]

| Tool, maker, URL | What it needs | Licence of code, weights, body model | Commercial use of output | Notes |
| --- | --- | --- | --- | --- |
| **GEM-X**. NVIDIA. https://github.com/NVlabs/gem-x, weights at https://huggingface.co/nvidia/GEM-X | One video, one person. Python 3.10+, PyTorch 2.10+, "CPU or CUDA" install paths, Docker and ARM64 inference mentioned. Model card lists "Linux", "Windows" and "macOS"; reference hardware is an A100 and no speed is given. Rendering previews needs Linux x86-64. `--camera-mode static` for a fixed phone [source] | Code Apache-2.0 with a few files under OpenMDW-1.1. Weights: "Use of the associated model is governed by the NVIDIA Open Model License Agreement." Body model is NVIDIA's SOMA, not SMPL. Depends on YOLOX, ViTPose, RT-DETR; their terms "retain their respective terms" and were not each read [source] | **Clearly allowed.** The card says the model "is ready for commercial or non-commercial use" and that all training data and the SOMA body model are NVIDIA's own or permissively licensed. Intended uses include "gaming, animation, 3D content creation". The licence: "NVIDIA claims no ownership rights in outputs." [source] | Released 30 October 2026. "outputs 77-joint poses using the SOMA parametric body model" with world-space trajectories. **Body only**: hands are a separate model whose weights are gated elsewhere. Output is `.pt` files; **no BVH or FBX export is documented**, so a small converter to SOMA BVH has to be written [source, inference]. Whether it runs at a useful speed on a Mac or on a CPU is not stated |
| **GVHMR**. Zhejiang University. https://github.com/zju3dv/GVHMR | NVIDIA GPU, SMPL [memory] | Own licence: "Permission to use, copy, modify and distribute this software and its documentation for educational, research and non-profit purposes only." "Any modification based on this work must be open-source and prohibited for commercial use." Commercial use by email to the authors [source] | **Clearly forbidden** without a separate licence | The quality leader of 2024 to 2025 by reputation [memory]. GEM-X comes from the same line of work [memory] |
| **WHAM**. https://github.com/yohanshin/WHAM | SMPL; "register for SMPL and SMPLify" [source] | Code MIT. SMPL non-commercial [source] | **Forbidden in effect**, through SMPL [inference] | |
| **TRAM**. https://github.com/yufu-wang/tram | SMPL, a modified DROID-SLAM | Code MIT; "Note that thirdparty models have their own licenses." [source] | **Forbidden in effect**, through SMPL [inference] | |
| **4D-Humans / HMR2**. https://github.com/shubham-goel/4D-Humans | SMPL neutral model by registration | Code MIT. No licence stated for the weights. Training data fetched from a link with no stated licence [source] | **Forbidden in effect**, through SMPL; weights unclear [inference] | |
| **EasyMocap**. Zhejiang University. https://github.com/zju3dv/EasyMocap | SMPL family; mainly several cameras | "Project Registration License (PRL) v1.0": use is free "provided that the Project Use is registered before such use begins", commercial or not [source] | **Unclear to forbidden**: registration is a form, and SMPL still applies [inference] | No BVH export mentioned [source] |
| **SAM 3D Body**. Meta. https://github.com/facebookresearch/sam-3d-body | A single image per frame. No video mode of its own [source] | "The SAM 3D Body model checkpoints and code are licensed under [SAM License]." The SAM License (updated 19 November 2025) grants a "non-exclusive, worldwide, non-transferable and royalty-free limited license" to use, reproduce, distribute and modify. It does not mention commercial use either way. It bars military, weapons, nuclear and sanctioned uses. Body model is Meta's MHR, not SMPL [source] | **Unclear, leaning allowed**: nothing forbids it, nothing grants it by name, and outputs are "AS IS" at the user's risk [source, inference] | Per-frame, so motion needs smoothing and a ground fix added. Community pipelines exist: SAM3D-OpenSim (video to FBX through Blender 5, 8 GB GPU, global translation and floor contact) has **no licence file** and says "for research and educational purposes"; ComfyUI has a SAM 3D Body video workflow that writes GLB [source] |
| **FreeMoCap**. FreeMoCap Foundation. https://github.com/freemocap/freemocap, docs at https://docs.freemocap.org | "One camera minimum, three recommended, plus a ChArUco board for calibration." But: "One camera gives you 2D tracking, not reliable 3D." Runs on "Apple Silicon (M1 or newer)", Windows and Linux x64; a graphics card is "Not required" [source] | AGPL-3.0 for the software and its Blender add-on. Trackers: RTMPose (default) and MediaPipe. No SMPL [source] | **Allowed, by inference.** AGPL binds the software and changes to it, not data it produces [memory, inference]. MediaPipe is Apache-2.0 [source] | See the detailed note below |
| **Pose2Sim**. https://github.com/perfanalytics/pose2sim | "from at least 2 points of view". Its one-camera sibling Sports2D is 2D in one plane [source] | BSD-3-Clause. Default pose model RTMPose. Its whole-body model "is retricted to non-commercial use only, due to one of its training datasets" [source] | Allowed with the body-only model; not with the whole-body one [inference] | Built for biomechanics. Writes `.trc`, `.c3d`, OpenSim `.mot`. No BVH or FBX [source] |
| **MediaPipe add-ons for Blender** | CPU only, any machine | MediaPipe is Apache-2.0 [source]. BlendArMocap was GPL and abandoned by its author [memory] | Allowed [inference] | What exists now: Mocapy (video to BVH on MediaPipe, "No GPU required", one commit, licence not confirmed) [source]; "MoCap AI", GPL-3.0 but sold at 9.99 USD; "Open Mocap", free but only for Blender 4.0 and older [snippet]. MediaPipe's depth from one camera is weak and jittery [memory] |

### FreeMoCap in detail

The task asked for a careful look. What its documentation says today [source unless marked]:

- **Licence.** AGPL-3.0. No SMPL anywhere in the pages read. The earlier memory was right.
- **One camera does not give 3D.** "One camera gives you 2D tracking, not reliable 3D." The
  one-camera mode exists to prove the pipeline works. Real capture means at least two
  cameras, three recommended, and a printed ChArUco board waved in front of them to calibrate.
- **Hardware the owner has against that.** A phone and a Mac's built-in camera are two views.
  The one-camera tutorial describes live capture from webcams; a guide named "Process a
  recording after the fact" exists but was not read, so whether separately filmed phone videos
  can be brought in and synchronised is not confirmed here. It could in earlier versions.
  [memory] Linux cameras "always use automatic exposure", which blurs fast motion.
- **Blender export.** "FreeMoCap saves FBX and BVH animation files as part of its Blender
  export", into the recording's `3d_models` folder, with a T-pose or A-pose rest pose and a
  choice of bone names: "Default, Metahuman, or DAZ G8.1". Metahuman naming is UE-style, which
  suits the house rig. glTF export is "commented out". "Blender export only works with
  MediaPipe for now", so the better tracker (RTMPose) cannot be used for it.
- **Verdict.** Free and commercially safe, but it needs more cameras than the owner has said
  he owns, a calibration step, and it is tied to MediaPipe for export. GEM-X does the same job
  from one phone video. Keep FreeMoCap as the fallback if GEM-X will not run. [inference]

## 3. Text to motion

### Hosted

| Tool, maker, URL | Free tier | Export and skeleton | Commercial use of free output | Public repo | Agent or automation | Account |
| --- | --- | --- | --- | --- | --- | --- |
| **Uthana**. https://uthana.com | "New accounts start with $5 of free credit." [source: uthana.com/llms.txt] Its blog and a search summary instead say 100 seconds of downloads a month [snippet]. Pay as you go since August 2026: Text-to-motion 3.0 is 0.10 USD a second, Video-to-motion 3.0 is 0.06, auto-rig 0.15 a rig; "Purchased credits do not expire"; downloads are not billed, generation is [source] | "Motion exports: FBX, GLB and BVH." Retargets onto an uploaded rigged biped ("upload a compatible rigged character") [source]. Clips of 4 to 10 seconds at 24, 30 or 60 fps [snippet] | **Allowed with a credit line.** Terms v2.0.0 (9 November 2026), 4.3: before a purchase Uthana keeps what rights it has and grants a "worldwide, nonexclusive, royalty-free license to reproduce, modify, display, distribute", covering sale and other commercial use, on condition of the credit "Animation generated with Uthana (uthana.com)." in credits, documentation or listings. After any purchase "a Paying Customer owns Customer Outputs" and the credit is no longer required, for earlier outputs too. No minimum purchase is stated [source] | **Allowed with a notice.** Section 5: the user may not distribute outputs "as AI-training datasets" and must "require recipients not to use the outputs for the prohibited model training or dataset redistribution". A public repo would need a licence note on those clip files saying so [source, inference] | **Expressly allowed.** "Once authorized, automated API requests, integrations, and agent workflows are permitted." It ships an "open-source local MCP server that gives Claude, Cursor, Codex and other agent hosts the Uthana tools" [source] | Account. Web, API |
| **Rokoko Create** text-to-motion. https://www.rokoko.com/pricing | Generation is unlimited on every plan; the free Starter plan may import 5 clips a month into Studio and exports FBX [source] | FBX; presets for Mixamo, HumanIK, UE Manny, 3ds Max Biped [source] | Not stated, as for Vision in section 1 | As section 1 | **Banned** (4.4) [source] | Rokoko ID |
| **Cinevva Prompt Animations**. Cinevva, Austin, Texas. https://app.cinevva.com/tools/animate | "Powered by NVIDIA Kimodo, hosted on Modal." Generation uses credits, also on the free plan; amounts not shown. Clips of 1 to 10 seconds [source] | BVH, or GLB with the clip baked onto an uploaded rigged GLB. It auto-detects "Mixamo, Tripo, Reallusion CC4, UE5, and generic humanoid bone naming", maps 22 body bones and ignores fingers [source] | **Not until a purchase.** Its guide says "output is yours", but its terms (27 November 2026) say content generated before the first credit purchase is under a promotional policy in which Cinevva reserves commercial rights, converting to the user's on a first purchase; paid plans get "full commercial rights to what you generate" [source] | Not on a free account [inference] | **Banned.** Section 7 prohibits "Use bots or automated systems to access the Service" [source] | Account. Web |
| **SayMotion**. DeepMotion. https://www.deepmotion.com/pricing-saymotion | Plan details did not load. DeepMotion's FAQ says free accounts are "for personal, non-commercial use" [source] | FBX, GLB, BVH, MP4 [snippet] | **Forbidden**, on the FAQ's wording | No | Not checked | Account |
| **Viggle PINOC**. Viggle. https://viggle.ai/pinoc/text-to-3d-motion | "There's a free trial. Sign in, try it for free, and upgrade when you need more." Limits not given [source] | FBX and GLB on a 65-bone skeleton with Mixamo-style names [source] | **Unknown.** Terms not read | Unknown | The page says it can be connected to an AI agent; API at 0.10 USD a request [source] | Account |
| **Cartwheel**. https://getcartwheel.com/pricing | No free plan. "We offer a 7-day free trial so you can evaluate whether Cartwheel meets your creation needs" [source] | Motion export and character upload cost no credits [source] | Unknown | Unknown | Unknown | Account |
| **Krikey**. https://www.krikey.ai/pricing | "20 One-time Credits"; no FBX export below Pro (15 USD a month) [source] | FBX on paid plans only | Moot | | | Account |
| **Meshy** animation library. https://www.meshy.ai/pricing | 100 credits a month; rigging and animation are on the free plan with 20 library animations [source] | FBX, GLB [snippet] | Allowed with attribution: free output is CC BY 4.0 ("we grant you a CC BY 4.0 license instead") [source] | CC BY 4.0 allows it [inference] | Terms page returned 404 | Account |
| **Motorica**. https://motorica.com | The site says only "The frontier motion model." with Contact and Login [source]. A guide says there is a free "Lite" tier for locomotion styles [snippet] | Unknown | Unknown | | | |
| **Kinetix** | No creator tool found; see section 1 | | | | | |

Meshy's library is a set of ready-made clips applied to a model, not a generator, so it belongs
to the other researcher's question. It is listed because the task named it.

### Open models

| Model, maker, URL | Code | Weights | Training data | Commercial use of output | Hardware, output |
| --- | --- | --- | --- | --- | --- |
| **Kimodo**. NVIDIA. https://github.com/nv-tlabs/kimodo, docs at https://research.nvidia.com/labs/sil/projects/kimodo/docs/ | "This codebase is licensed under Apache-2.0." [source] | SOMA and G1 checkpoints: NVIDIA Open Model License. The SMPL-X checkpoint is under a separate "NVIDIA R&D Model" licence: do not use that one [source] | Kimodo-SOMA-RP: the proprietary Bones Rigplay set, about 700 hours of studio capture. Kimodo-SOMA-SEED: the public BONES-SEED set, 288 hours [source] | **Clearly allowed** for the SOMA checkpoints. Model cards: "This model is ready for commercial use." Licence: "Models are commercially usable." and "NVIDIA claims no ownership rights in outputs." Intended uses include "game or media animation". Rights end if the user circumvents "any technical limitation, safety guardrail" [source] | "requires ~17GB of VRAM to generate locally entirely on GPU"; with `TEXT_ENCODER_DEVICE=cpu` under 3 GB, slower. Tested on RTX 3090 and 4090 and A100. "developed and primarily tested on Linux"; macOS not mentioned. Needs the gated `meta-llama/Meta-Llama-3-8B-Instruct` as text encoder, so a Hugging Face account and Meta's licence accepted by the owner. 30 fps, up to 10 seconds, BVH with `--bvh` on the 77-joint SOMA skeleton [source] |
| **HY-Motion 1.0** (Hunyuan Motion). Tencent. https://github.com/Tencent-Hunyuan/HY-Motion-1.0 | Tencent's own community licence [source: model card tag `tencent-hunyuan-community`]. The licence file would not load | Same | "over 3,000 hours of diverse motion data", sources not named. Acknowledges SMPL and SMPL-H [source] | **Unclear, likely forbidden where the owner lives.** A GitHub issue says the licence's Territory excludes the EU, the UK and South Korea, as Tencent's sister licences do, and those bar "the Output" outside the Territory [snippet]. The owner's budget is in pounds [inference] | 26 GB of video memory (24 GB for Lite) [source]. Out of reach of home hardware either way |
| **MoMask**. https://github.com/EricGuo5513/momask-codes | "This code is distributed under an MIT LICENSE", with the note that it depends on SMPL, SMPL-X and datasets with their own licences [source] | Not separately licensed | HumanML3D and KIT-ML [source] | **Forbidden in effect.** HumanML3D is rebuilt from AMASS ("Due to the distribution policy of AMASS dataset, we are not allowed to distribute the data directly"), and AMASS bars training "for commercial use of any kind" [source, inference] | Writes BVH [source] |
| **MDM**. https://github.com/GuyTevet/motion-diffusion-model | MIT; depends on "CLIP, SMPL, SMPL-X, PyTorch3D" and "datasets that each have their own respective licenses that must also be followed" [source] | Same | HumanML3D, KIT [memory] | **Forbidden in effect**, as MoMask [inference] | |
| **T2M-GPT**. https://github.com/Mael-zys/T2M-GPT | Apache-2.0 [source] | Same | "HumanML3D and KIT-ML" [source] | **Forbidden in effect**, as MoMask [inference] | |
| **MotionGPT**. https://github.com/OpenMotionLab/MotionGPT | MIT, with the same note on SMPL and datasets. A successor, MotionGPT3, was announced 30 June 2025 with no licence stated on this page [source] | Same | HumanML3D [memory] | **Forbidden in effect**, as MoMask [inference] | |

### Why Kimodo fits this job

- It is the only open text-to-motion model found whose weights and training data are both
  cleared for commercial use. [source, inference]
- It takes more than text: "full-body pose keyframes, end-effector positions/rotations, 2D
  paths, and 2D waypoints". A `fullbody` constraint is a list of frame numbers with per-joint
  axis-angle rotations (`local_joints_rot`) and root positions; `left-hand`, `right-hand`,
  `left-foot` and `right-foot` constraints pin one limb. [source] That is pose-to-pose
  animation with a trained model as the inbetweener: type in the wind-up, the contact and the
  recovery of a greatsword swing and let it fill the motion between them. [inference]
- It ships a local web demo with a "Timeline Editor: Add and edit keyframes and constrained
  intervals on multiple constraint tracks", which is where the documentation says to author
  constraints; the JSON format is documented, so a script can write them too. [source,
  inference]
- Limits: 10 seconds a clip; one fixed body proportion; the model predicts a 30-joint skeleton
  that "removes most finger and hand detail", so fingers come out static; its public training
  set lists locomotion as the largest group and only 20 clips under "Martial Arts", with no
  weapons category, so weapon attacks will lean on the constraints and the prompt. [source,
  inference] Nobody's result for a greatsword swing was seen.
- If there is no NVIDIA card: Cinevva hosts the same model but its free terms do not fit (see
  above). A rented GPU costs money. A free hosted notebook might hold it with the text encoder
  on the CPU; this was not checked and such services have their own terms. [inference]

A side finding for the other researcher: **BONES-SEED**
(https://huggingface.co/datasets/bones-studio/seed) is "an open dataset of 142,220 annotated
human motion animations", about 288 hours, as BVH on the SOMA skeleton, under its own
`bones-seed-license`, gated behind agreeing to share Hugging Face details. Its licence text
was not read, and the page says only that "expanded datasets" are "available for commercial
licensing". [source] Treat as unknown until someone reads the licence.

## 4. Keyframing aids

### Cascadeur (Nekki), https://cascadeur.com/plans

| Point | Finding |
| --- | --- |
| Free plan | "Free forever". Includes "Complete animation toolset", "Rigging tools", "Physics-based tools", "Inbetweening tool", "Animation unbaking". **"Export to .casc format only. .fbx and .dae are not available"** and **"Only non-commercial use"**. FAQ: "Free and Educational plans don't allow any commercial use." and "Free: Only proprietary CASC format." [source] |
| Left-over wording | The same page still carries the older limits ("300 frames per scene", "120 joints per scene") and a revenue test of "less than US $100,000.00" without tying them clearly to a plan [source]. The earlier free tier exported FBX within those limits [memory]. That is gone |
| Indie plan | Commercial use if "The revenue must be less than $100k per year". Exports CASC, FBX, DAE, USD, GLTF. The page showed 9 GBP a month or 4 GBP a month billed yearly; a trade article gives 19 USD a month or 8 USD billed yearly [source]. About 50 to 100 GBP a year, so not free |
| Retargeting | Pro only ("Animation retargeting"); Pro is 22 GBP a month or 15 billed yearly on the page [source] |
| AutoPosing and physics | Listed as features; the page's per-plan ticks did not come through. Version 2026.2 extended AutoPosing so "hands and feet now adjust to surrounding geometry"; AI inbetweening "is not always physically accurate and may need physics tools or manual correction" [source: digitalproduction.com, 3 August 2026] |
| Custom rig | Yes. It imports FBX and DAE, and "GLB/GLTF/VRM" with presets that bring in "the 3d meshes and Joints". The Quick Rigging Tool has the user drag each joint onto a template once, then "will recognize the skeleton next time" from a saved template [source]. So the 65-joint rig can be brought in as GLB and set up once |
| Platform | "Windows 10 version 1809 or later, Windows 11, Ubuntu 20.04 to 22.04.1 and macOS 13.3 or later" [source: the same article] |
| Scripting | 2026.2 adds Python UI support and "a simple MCP server" [source: the same article], so an agent could drive it, on a paid plan |

Verdict: the best tool for a non-animator to pose a body believably, and now closed to this
project at zero cost on two counts. If the owner later spends anything on animation, Indie for
one year is the first thing to buy. [inference]

### Blender

| Aid | Finding |
| --- | --- |
| Built in | Blender's own Pose Library (asset browser), Bezier and stepped keys, the NLA, IK constraints and `bpy` are all there and GPL, which does not reach the files made with it [memory] |
| Free add-ons found | On extensions.blender.org: "Anim Offset Pro" and "Anim Auto Offset" (shift a pose change across many keys), and a free "Retarget" add-on by KBS-DEV with an AnimAide pie menu [snippet]. extensions.blender.org refused the read, so their licences and Blender versions are not confirmed |
| Paid, for completeness | Animatica Marionette (59 USD), "Pose Library to Action&Pose" (6 USD), "PoseFill AI" (GPL but a 22 GB local model) [snippet] |
| CC0 pose packs | **None found.** The practical CC0 pose source is the Quaternius library itself: take single frames of its clips as starting poses [inference] |

### A clip written wholly by script

What was found, and it is thin:

- No write-up was found of a game's attack animations authored end to end by a script or by a
  language model and judged against hand-made work. [snippet: one search]
- The method itself is standard pose-to-pose. Tutorials build a sword swing from three keys
  (start, extreme, return) with a short hold, and one guide puts the single most important key
  at about 60 per cent of the clip, the attack's tipping point, with ease-in. [snippet]
- A 2025 paper, "Generating Detailed Character Motion from Blocking Poses" (Goel, Tevet, Liu,
  Fatahalian), names the problem exactly: turning "sparse, coarsely posed, imprecisely timed
  blocking poses" into detailed motion with a diffusion model. No code release was found.
  [source: arxiv.org/abs/2509.16064] Kimodo's keyframe constraints are a released tool that
  does this. [inference]
- A vendor page for the Blender MCP server says an agent is good at "blocking out animation
  poses or timing" and leaves curve polish to a person, and Blender's own notice warns the
  server runs model-written code with no guard. [snippet] A headless script the agent writes
  and the owner can read is the safer form. [inference]

Is it practical? For these clips, probably, within limits. [inference throughout]

- The clips are short (9 to 45 frames at 30 fps) and the game re-times them to the
  simulation anyway, so four to six poses a clip is the whole job.
- Start from an existing CC0 clip wherever one is near. A backpedal is a forward jog with the
  legs' phase reversed and the torso lean flipped; a strafe is harder, and the paid Quaternius
  tiers (about 25 USD in all, CC0) already hold eight-way jog and walk and side dodges
  according to `combat_animation.md`, so those are bought more cheaply than made; a
  two-handed swing can start from the
  one-handed chain with the off hand constrained to the grip and the torso rotation widened.
- Drive hands and feet by IK targets in the script and bake, instead of typing arm angles.
  The weapon's path is then a curve the script controls directly, which is what makes an
  attack read.
- What a script cannot supply is judgement of weight and timing. The check is screenshots and
  a turntable video per clip, looked at by the owner. Budget several rounds a clip.
- The repo already has the rule that fits: Blender prints `FINISHED` regardless, so each
  script must assert its own output.

## 5. Getting the result onto the house rig: only what is new

Section 8 of `combat_animation.md` stands. Additions and one correction:

| New item | Finding |
| --- | --- |
| **One source skeleton for the home route** | Kimodo and GEM-X both use NVIDIA's SOMA skeleton with 77 joints. Kimodo writes standard plain-text BVH with `--bvh`, at the generated frame rate (30 fps), in centimetres, and `--bvh_standard_tpose` makes the rest pose a T-pose. A T-pose BVH of the skeleton is in the repo's assets. Its exporter strips End Site blocks "for Blender ... compatibility" [source, snippet]. So the plain `bpy` constraint-and-bake script of section 8 needs one SOMA-to-house bone map, written once, and Blender's built-in BVH importer [memory]. The SOMA joint names were not on any page read; print them from the T-pose BVH first |
| **GEM-X has no BVH export** | It writes `.pt` files and documents no converter. Kimodo's `kimodo_convert` turns "SOMA `.bvh` ↔ Kimodo `.npz`" but says BVH import is "intended for BVHs produced by Kimodo". A converter from GEM-X's output to SOMA BVH is a small script to write and test, not something that exists [source, inference] |
| **NVIDIA's SOMA Retargeter** (https://github.com/NVIDIA/soma-retargeter) | Named by both projects only for retargeting SOMA motion to the Unitree G1 robot [source]. Not a character retargeter as far as was read |
| **ComfyUI-Kimodo** (https://github.com/jtydhr88/ComfyUI-Kimodo, Apache-2.0) | Adds "Retarget motion onto Mixamo-rigged FBX characters and export animated FBX" and an optional foot-skate cleanup whose prebuilt binary is Windows only. One commit. Needs the Autodesk FBX SDK Python bindings [source]. A reference for the bone map, not a pipeline to adopt [inference] |
| **`ohao` SDK** (PyPI `ohao`, GitHub OhaoTech/ohao-sdk) | MIT. `retarget()` takes a BVH or FBX and a character, has `mixamo` and `ue5` presets and a JSON preset for custom rigs, and runs Blender (3.6+) headless by default. Local retargeting is free; its video processing is a paid cloud service [snippet]. PyPI's page would not load, so none of this is confirmed. Worth reading its source before writing a bone-map script from nothing |
| **Skip the retarget by exporting UE-style names** | Rokoko's FBX export has an Unreal Manny preset; QuickMagic lists "UE5.5, UE5.6"; FreeMoCap's Blender export offers "Metahuman" bone naming [source]. With matching names the job shrinks to rest pose and proportions. The house rig's names are UE5-style, so try a name-for-name copy first and measure what is left [inference] |
| **Let the service retarget** | Uthana and Cinevva both put the motion straight onto an uploaded rigged GLB or FBX. Cinevva maps "22 humanoid body bones and ignores fingers" and recognises UE5 naming [source]. This uploads the game's character to a third party, which the owner should decide on, and a Quaternius CC0 body would do as the stand-in |
| **Cascadeur retargeting** | Pro plan only [source]. Not a free route |
| **Diffeomorphic BVH Retargeter** | A Blender add-on (2.83 and later) with a scripting section in its wiki; a BVH retargeter, "not an FBX retargeter" [snippet]. Not read |
| **Correction to section 8's Mixamo row** | Not from this session's reading: the task brief states the Quaternius rig has 65 joints with UE5-style names. Section 8 says its names "are not published on any page read" and gives 65 joints to Mixamo from memory. If the brief's figures were printed from the GLB, section 8 can be updated from that; this note adds no new evidence either way |

Order of work for the home route [inference]:

1. Print the SOMA T-pose BVH's joint list and the house rig's, and write the bone map by hand.
2. One headless script: import BVH, scale centimetres to metres, align rest poses, constrain
   and bake to the house armature at 30 fps, zero or keep root motion as the game needs,
   assert bone count and clip length, export GLB.
3. A second pass per clip for the things no generator gives: fingers closed on the grip, the
   off hand's IK target, feet pinned during contact, trimmed to the state's length.

## 6. Ruled out by licence, in one place

| Tool | Why |
| --- | --- |
| Cascadeur Free | "Only non-commercial use"; exports `.casc` only [source] |
| DeepMotion Animate 3D and SayMotion, free tier | "personal, non-commercial use" [source] |
| Plask, free tier | Terms allow only "personal non-commercial use" short of a Commercial plan; terms dated 2023 [source] |
| Cinevva, free tier | Commercial rights reserved to Cinevva until a first purchase; bots banned [source] |
| GVHMR | "educational, research and non-profit purposes only" [source] |
| WHAM, TRAM, 4D-Humans | MIT code on the SMPL body model, which bars commercial use [source, inference] |
| EasyMocap | Registration licence plus SMPL [source, inference] |
| MoMask, MDM, T2M-GPT, MotionGPT | Trained on HumanML3D, which is AMASS, which bars training for commercial use [source, inference] |
| HY-Motion 1.0 | Territory said to exclude the UK and EU [snippet]; 24 to 26 GB of video memory [source] |
| SAM3D-OpenSim | No licence file; "for research and educational purposes" [source] |

Not ruled out but not established: Rokoko free (silent), Move One (EULA unread), QuickMagic
("depend on the plan"), Flow Studio, Meshcapade, Viggle PINOC, SAM 3D Body (licence silent on
commercial use), BONES-SEED.

## 7. Refusals, failures and what is still unknown

Refused or failed, and left alone:

- **autodesk.com** returned 403 for the Flow Studio product page. Not retried, and its
  regional pricing pages were not tried. Flow Studio's figures are from search summaries.
  Before that refusal was understood as covering Autodesk, one post on the separate host
  blogs.autodesk.com was read; it held no tier detail.
- **radicalmotion.com/pricing** answers with a 301 to the Autodesk page above. Not followed
  further.
- **meshcapade.com/pricing** returned 403. Not retried. Its Notion help page appeared in a
  search summary and was not opened.
- **extensions.blender.org** returned 403 (the "Retarget" add-on page). Not retried.
- **developer.blender.org** returned 403 (the 5.2 animation release notes). Not retried.
- **pypi.org/project/ohao** answered "A required part of this site couldn't load." Not
  retried and PyPI's other endpoints were not used.
- **github.com** returned 503 for HY-Motion's `License.txt`, and the raw file and a second
  guess at its name returned 404. The licence text is unread.
- 404s on guessed or stale addresses: move.ai/pricing, docs.move.ai's general pricing page,
  www.move.ai/move-one-eula (an address a search gave), quickmagic.ai/pricing,
  meshy.ai/terms, plask.ai/terms (the real terms were found at /en-US/docs/100002), one
  guessed Rokoko terms address (the real one is rokoko.com/studio-term-of-use).
- deepmotion.com/pricing-saymotion loaded with no plan content.
- docs.rokoko.com's older Vision terms redirect to the support site's front page. Not
  followed.
- cgchannel.com refused an earlier session and was not tried; two of its articles (Rokoko
  Create's free text-to-motion, Cascadeur) appeared in search results only.
- Reddit and Fandom were not tried.

Still unknown, in the order it matters:

- **Whether the home Linux box has an NVIDIA card, and how much video memory.** It decides
  whether route 1 is free.
- **How Kimodo does on a two-handed weapon swing.** No example was seen. Test with one prompt
  and three key poses before building anything around it.
- **Whether GEM-X runs acceptably on the Mac or on a CPU**, what exactly its `.pt` output
  holds, and how it copes with a fast swing and a prop. Its card lists macOS and gives no
  speed.
- **The SOMA skeleton's joint names and rest pose**, needed for the bone map.
- **The licences of GEM-X's helpers** (YOLOX, ViTPose, RT-DETR, optional ViPE). The card says
  everything is commercially compatible; `ATTRIBUTIONS.md` was not read.
- **The NVIDIA "Trustworthy AI" terms** the model licence points to (section 2.3). Not read.
- **Meta's Llama 3 licence**, which the owner must accept to fetch Kimodo's text encoder. It
  allows commercial use [memory]. Its access form asks for personal details [memory], so only
  the owner can do it.
- **Uthana's free allowance** (5 USD of credit against 100 seconds a month), and whether a
  public repo's notice satisfies its section 5.
- **Whether Rokoko's free tier may be used commercially.** One email to Rokoko would settle
  it.
- Move One's EULA, QuickMagic's user agreement, Viggle's terms, Flow Studio's terms,
  Meshcapade's free terms, the BONES-SEED licence.
- Whether FreeMoCap can take separately filmed phone videos.
- How any clip from any of these looks. Nothing was generated or watched.

Search budget: 25 web searches were used, the whole allowance.

## Sources

- Cascadeur: https://cascadeur.com/plans,
  https://cascadeur.com/help/rig/rig_mode/quick_rigging_tool,
  https://cascadeur.com/help/category/282, https://cascadeur.com/help/getting_started/export_fbxdae,
  https://digitalproduction.com/2026/08/03/cascadeur-2026-2-adds-animation-layers/
- Rokoko: https://www.rokoko.com/products/vision, https://www.rokoko.com/pricing,
  https://www.rokoko.com/insights/introducing-rokoko-vision-3-0,
  https://www.rokoko.com/studio-term-of-use
- Move AI: https://docs.move.ai/knowledge/move-one-pricing, https://www.move.ai/,
  https://www.move.ai/terms-of-use
- DeepMotion: https://www.deepmotion.com/pricing-animate3d, https://deepmotion.com/faq
- Plask: https://plask.ai/pricing, https://plask.ai/en-US/docs/100002
- QuickMagic: https://www.quickmagic.ai/
- Kinetix: https://www.kinetix.tech/
- Uthana: https://uthana.com/, https://uthana.com/pricing, https://uthana.com/terms,
  https://uthana.com/llms.txt
- Cinevva: https://app.cinevva.com/guides/ai-animation-generators-3d,
  https://app.cinevva.com/tools/animate, https://app.cinevva.com/legal/terms
- Viggle: https://viggle.ai/pinoc/text-to-3d-motion
- Cartwheel, Krikey, Meshy, Motorica: https://getcartwheel.com/pricing,
  https://www.krikey.ai/pricing, https://www.meshy.ai/pricing, https://motorica.com/
- NVIDIA Kimodo: https://github.com/nv-tlabs/kimodo,
  https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1, https://huggingface.co/nvidia/Kimodo-SOMA-SEED-v1.1,
  https://research.nvidia.com/labs/sil/projects/kimodo/docs/ (index, installation,
  `user_guide/output_formats.html`, `user_guide/constraints.html`,
  `user_guide/motion_convert.html`, `key_concepts/skeleton.html`),
  https://github.com/jtydhr88/ComfyUI-Kimodo
- NVIDIA GEM-X: https://github.com/NVlabs/gem-x, https://huggingface.co/nvidia/GEM-X
- NVIDIA Open Model License:
  https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-license/
- BONES-SEED: https://huggingface.co/datasets/bones-studio/seed
- Body model and data licences: https://smpl.is.tue.mpg.de/modellicense.html,
  https://amass.is.tue.mpg.de/license.html, https://github.com/EricGuo5513/HumanML3D
- Open video-to-motion: https://raw.githubusercontent.com/zju3dv/GVHMR/main/LICENSE,
  https://github.com/yohanshin/WHAM, https://github.com/yufu-wang/tram,
  https://github.com/shubham-goel/4D-Humans,
  https://raw.githubusercontent.com/zju3dv/EasyMocap/master/LICENSE,
  https://github.com/zju3dv/EasyMocap, https://github.com/perfanalytics/pose2sim,
  https://github.com/facebookresearch/sam-3d-body,
  https://raw.githubusercontent.com/facebookresearch/sam-3d-body/main/LICENSE,
  https://github.com/AitorIriondo/SAM3D-OpenSim, https://docs.comfy.org/tutorials/utility/sam3d-body,
  https://github.com/google-ai-edge/mediapipe, https://github.com/justinjohn0306/Mocapy
- FreeMoCap: https://github.com/freemocap/freemocap,
  https://github.com/freemocap/freemocap_blender_addon, https://docs.freemocap.org/documentation/,
  https://docs.freemocap.org/tutorials/single-camera, https://docs.freemocap.org/guides/export-formats,
  https://docs.freemocap.org/reference/system-requirements,
  https://docs.freemocap.org/tutorials/choose-a-tracker
- Open text-to-motion: https://github.com/EricGuo5513/momask-codes,
  https://github.com/GuyTevet/motion-diffusion-model, https://github.com/Mael-zys/T2M-GPT,
  https://github.com/OpenMotionLab/MotionGPT, https://github.com/Tencent-Hunyuan/HY-Motion-1.0,
  https://huggingface.co/tencent/HY-Motion-1.0
- Blocking poses paper: https://arxiv.org/abs/2509.16064
- Seen in search summaries only: https://github.com/Tencent-Hunyuan/HY-Motion-1.0/issues/49,
  Autodesk's Flow Studio compare pages, https://pypi.org/project/ohao/,
  https://extensions.blender.org/add-ons/retarget/, https://blendermcp.org/use-cases/animation,
  https://bitbucket.org/Diffeomorphic/retarget_bvh.git/wiki, the itechguides.com and
  aitoolsatlas.ai listings for Move and QuickMagic, Meshcapade's Notion page on credits,
  https://ourcodeworld.com/articles/read/4531/how-ai-motion-capture-works-and-what-developers-should-know
