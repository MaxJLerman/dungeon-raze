// The Lava Tower's ledger of climbs (docs/notes/height.md, "The Lava Tower"): the lectern beside
// the tower's doorway in the test world, the screen it opens (08i_climbs.js, state "climbs",
// #scr-climbs) with a list of every kept climb and one climb's section by section, a store that
// is damaged, the press that opens it and Back. The hall's lectern still opens the run ledger.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t77.mjs node frontend/test.mjs smoke
// Also on the phones: DEVICE=<id> (frontend/tests/devices.mjs), or all with
// JUMP=1 node frontend/tests/touch-all.mjs frontend/tests/t77.mjs, where a tap on the prompt, the
// fit and the Back gesture are read too. Then look at frontend/shots/t77-list.png (the list with
// a climb picked: the date, class, time and where it got to on each row, Best marked) and
// t77-narrow.png (one climb: a line for each section, a dash where it was not reached) on the
// desktop and on the smallest phone (pixel-5 is the shortest, moto-g4 the narrowest).
// The tower grows to six sections by the end of this branch: a step that needs more puts
// down copies of the first at the end of DF.TOWER_SECTIONS for its length (wide(n)), and the next
// step takes them off. None writes out a count of sections.
import { jstep } from "./lib/jump.mjs";
import { K as COURSE } from "./lib/course.mjs";

// wide(n) makes the tower n sections or more. when(d, h, m) is a local time in November 2026.
// A climb as the store keeps it is made by cl(), of the tower as it is now (lay, n and the ids
// of DF.TOWER_SECTIONS) unless it says: mk(o, times) takes the seconds of each section
// ([seconds, backs]) and sums the climb's time from them. stock(ended, open) leaves nothing
// kept but those, by the store's own calls. The mouse lock is stood in for, as in t8, so a
// refusal cannot set G.noLock for later steps. The six climbs of climbs() are what the screen
// is read from: two of this layout that reached the top (the second of two classes), one not
// finished, the open one, and two of another layout that had six sections (one finished).
const K = COURSE + `
  const N0 = (window.__t77n ??= DF.TOWER_SECTIONS.length); DF.TOWER_SECTIONS.length = N0;
  const wide = (n) => { while (DF.TOWER_SECTIONS.length < n) DF.TOWER_SECTIONS.push({ ...DF.TOWER_SECTIONS[0], id: "t77-" + DF.TOWER_SECTIONS.length, name: DF.TOWER_SECTIONS.length + 1 + " Stones" }); return DF.TOWER_SECTIONS.length; };
  DF.setClass("tanker");
  const LAY = DF.TOWER.lay, KEY = DF.CLIMBS_KEY, $ = (id) => document.getElementById(id), scr = $("scr-climbs"), shown = () => !!scr && scr.classList.contains("show");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), ready = () => sleep(420);
  const when = (d, h, m) => new Date(2026, 10, d, h, m).getTime(), txt = (e) => (e ? e.textContent.trim() : null), seen = (e) => !!e && e.getClientRects().length > 0;
  const B = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, !!v]));
  const ids = () => DF.TOWER_SECTIONS.map((s) => s.id), names = () => DF.TOWER_SECTIONS.map((s) => s.name);
  const mk = (o, times, same = null) => { const secs = times.map(([t, backs], i) => ({ id: (o.ids || ids())[i], t, backs })), sum = secs.reduce((a, s) => a + s.t, 0);
    return { v: 1, lay: LAY, n: secs.length, cls: ["tanker"], t: sum, done: false, sec: 0, ...o, ids: undefined, secs, ...(same || {}) }; };
  const stock = (ended = [], open = null) => { DF.climbsDrop(); for (const c of ended) DF.climbEnd(c); if (open) DF.climbKeep(open); };
  const OLD = ["stones", "x1", "x2", "x3", "x4", "x5"];
  const climbs = () => {
    const P = mk({ at: when(20, 9, 5), done: true, sec: 3 }, [[150.1, 0], [200.2, 1], [150.1, 2]]);
    const Q = mk({ at: when(21, 10, 0), cls: ["fighter", "mage"], done: true, sec: 3 }, [[200, 0], [240, 0], [200, 0]]);
    const R = mk({ at: when(22, 11, 0), cls: ["ranger"], sec: 1 }, [[120.5, 1], [30, 0], [0, 0]]);
    const S = mk({ at: when(23, 8, 0), lay: LAY - 1, cls: ["assassin"], done: true, sec: 6, ids: OLD }, [[60, 0], [70, 0], [80, 0], [90, 1], [50.3, 0], [60, 0]]);
    const T = mk({ at: when(24, 8, 0), lay: LAY - 1, cls: ["mage"], sec: 4, ids: OLD }, [[10, 0], [20, 0], [30, 0], [40, 0], [5, 0], [0, 0]]);
    const O = mk({ at: when(25, 12, 0), cls: ["mage"], sec: 2 }, [[130.9, 0], [70, 1], [20.3, 0]]);
    return { P, Q, R, S, T, O, ended: [P, Q, R, S, T], open: O };
  };
  // the screen as it is: the rows, each as [classes, date and where it got to (the tags with it), time]
  const rows = () => [...document.querySelectorAll("#cbList .lg-row")];
  const rowText = (r) => [txt(r.querySelector(".a")), txt(r.querySelector(".b")), txt(r.querySelector(".s"))];
  const lines = () => [...document.querySelectorAll("#cbGrid .lg-st:not(.head)")].map((l) => [...l.children].map(txt));
  const head = () => ({ kick: txt($("cbKick")), cls: txt($("cbCls")), meta: txt($("cbMeta")), time: txt($("cbTime")) });
  const stand = (x, z, yaw) => { DF.show("play"); DF.TOUCH.release(); G.manual = true; p = G.player; p.x = x; p.z = z; p.yaw = yaw; p.state = "free"; p.air = false;
    cam.yaw = yaw; cam.pitch = 0.15; cam.px = x; cam.pz = z; cam.cd = cam.dist; DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); return p; };
  const pr = () => { const e = $("prompt"); return e.style.display === "none" ? "" : e.textContent.trim(); };
  const press = () => { tap("interact"); run(1 / 60); };
  // the test world, the player at the lectern as the player comes to it from the spawn, the screen opened by Interact and the guard waited out
  const open = async (list = null, wait = true) => { if (list) stock(list.ended, list.open); DF.enterCourse(); cur(); stand(2, 7.3, 0); press(); await draw(); if (wait) await ready(); return shown(); };
  const shut = async () => { if (G.state === "climbs") { await ready(); DF.climbsClose(); await draw(); } };
  const short = () => [...scr.querySelectorAll("button")].filter(seen).filter((b) => b.getBoundingClientRect().height < 43.5).map((b) => b.id || b.className);
  const outside = () => [...scr.querySelectorAll("*")].filter(seen).filter((e) => { const r = e.getBoundingClientRect(), box = e.matches("#cbList, .lg-body, .lg-foot");
    return r.width > 0 && (r.left < -0.5 || r.right > innerWidth + 0.5 || (box && (r.top < -0.5 || r.bottom > innerHeight + 0.5))); }).map((e) => e.id || e.className || e.tagName);
  const cv = $("c"), was = cv.requestPointerLock; cv.requestPointerLock = () => Promise.reject(new Error("test"));
`;
// a fake standard pad, as t34's: pad(b) holds button b down (-1 for none) and polls, padPress(b) presses and lets go
const PADS = `const mkPad = (b) => ({ id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", index: 0, connected: true, mapping: "standard", timestamp: performance.now(),
    buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: i === b, value: i === b ? 1 : 0 })), axes: [0, 0, 0, 0] });
  const was2 = Object.getOwnPropertyDescriptor(navigator, "getGamepads"); let pads = [];
  Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => pads });
  const pad = (b) => { pads = [mkPad(b)]; DF.PAD.poll(1 / 60); }, padPress = (b) => { pad(b); pad(-1); };
  const unpad = () => { pads = []; DF.PAD.poll(1 / 60); DF.PAD.setActive(false); if (was2) Object.defineProperty(navigator, "getGamepads", was2); else delete navigator.getGamepads; };`;
// A step ends with the lock put back, the tower's sections as they were and nothing kept, and the
// test world entered again: but for one that has a shot to take, which leaves what it shows
const step = (name, body, shot) =>
  jstep(name, K + `try { ${body} } finally { cv.requestPointerLock = was; G.noLock = false; DF.TOWER_SECTIONS.length = N0;
    ${shot ? "" : "DF.climbsDrop(); DF.enterCourse(); G.manual = true;"} }`, shot);

export default [
  step("the lectern", `
    // in the test world beside the tower's doorway, its block last, and clear of every course, doorway and the way between them
    const c = {}, out = {}, w0 = DF.genCourse(), Lc = w0.lectern, last = w0.blocks[w0.blocks.length - 1];
    c.at = !!Lc && Lc.x === 2 && Lc.z === 9.3 && Lc.book === "climbs" && Number.isFinite(Lc.yaw);
    c.block = !!Lc && last.x0 < Lc.x && last.x1 > Lc.x && last.z0 < Lc.z && last.z1 > Lc.z && last.y0 === 0 && !last.mv && !last.run && !last.pad && !last.door;
    // no other world has one: the Yard, the tower and the hall's has its own
    c.alone = DF.genYard().lectern === null && DF.genTower().lectern === null && !!DF.genHub().lectern;
    // the middle's platform holds it, beside the doorway to the tower (at 0, 8) and not within its reach or its frame
    const way = w0.ways.find((q) => q.to === "tower"), post = DF.WAY_LOOK.wide / 2 + DF.WAY_LOOK.post;
    c.beside = Math.abs(Lc.x - way.x) > 1.5 && last.x0 >= way.x + post - 1e-9 && Math.hypot(Lc.x - way.x, Lc.z - way.z) > DF.COURSE_WAY.near + 1 && last.z1 <= 10 && last.x1 <= 10;
    // clear of the walks a player makes, by a body's radius at least: straight from the spawn to each doorway and each course's pad, and from the spot
    // a doorway lets them go (COURSE_WAY.near + 2.5 m before it) to every pad and every other doorway's. The distance is the exact one, of a segment to the
    // block's box (it is convex along the segment, so the search is exact), not a count of points on it: a line through the box's corner is 0
    // The walks between two pads are left out: a player goes to a pad from the spawn or from a doorway, and a straight line from one pad to another crosses the
    // middle platform at every spot of it (no place on it clears them all), though nobody walks it.
    const front = (q) => [q.x + Math.sin(q.yaw) * (DF.COURSE_WAY.near + 2.5), q.z + Math.cos(q.yaw) * (DF.COURSE_WAY.near + 2.5)], pads = w0.courses.map((k) => [k.pad.x, k.pad.z]);
    const spawn = [w0.spawn.x, w0.spawn.z], doors = w0.ways.map((q) => [q.x, q.z]), fronts = w0.ways.map(front), r = 0.4;
    const gapTo = (a, b) => { const f = (t) => { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return Math.hypot(Math.max(last.x0 - x, 0, x - last.x1), Math.max(last.z0 - z, 0, z - last.z1)); };
      let lo = 0, hi = 1; for (let i = 0; i < 100; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (f(m1) < f(m2)) hi = m2; else lo = m1; } return f((lo + hi) / 2); };
    const fromSpawn = [...doors, ...pads].map((b) => gapTo(spawn, b)), between = fronts.flatMap((a, i) => [...pads, ...fronts.filter((_, j) => j !== i)].map((b) => gapTo(a, b)));
    out.spawnLeast = +Math.min(...fromSpawn).toFixed(3); out.betweenLeast = +Math.min(...between).toFixed(3);
    c.clear = Math.min(...fromSpawn) >= r; c.walks = Math.min(...between) >= r;
    // the walk that went through its corner when it stood at (2, 8.5): from the tower's way out to the gaps' pad
    c.corner = gapTo(front(way), [5, 12]) >= r;
    // it is in no course's box, and no block of the others is within a body of it
    out.boxes = w0.courses.map((k) => k.box); c.boxes = w0.courses.every((k) => Math.max(k.box.x0 - last.x1, last.x0 - k.box.x1, k.box.z0 - last.z1, last.z0 - k.box.z1) > 0);
    c.blocks = w0.blocks.slice(0, -1).every((b) => b.y1 <= 0 || Math.max(b.x0 - last.x1, last.x0 - b.x1, b.z0 - last.z1, last.z0 - b.z1) >= r || b === w0.blocks[0]);
    return all(B(c), out);`),
  step("opens", `
    // Interact at the lectern, in the test world, opens the climbs and not the run ledger; the prompt names it; a tap on it and a pad's button do too
    const c = {}, out = {}; stock(); wide(3); DF.enterCourse(); cur(); const lec = w.lectern, key = () => (DF.TOUCH.on ? "TAP" : DF.keyName(DF.BIND.interact));
    stand(2, 7.3, 0); c.prompt = pr() === key() + " Read the climbs" && DF.lecternAt() === lec;
    // 3 m under the platform's edge there is no book to read, and the same spot on the platform has one
    p.y = -3; DF.HUD.update(1 / 60); c.below = DF.lecternAt() === null && pr() === ""; stand(2, 7.3, 0); p.y = 0; c.level = DF.lecternAt() === lec;
    // 2.5 m off and turned 1.1 rad it reads, 3 m away or turned 1.3 rad or facing away it does not, nor while the player is busy
    stand(2, 6.8, 1.1); c.edge = DF.lecternAt() === lec; stand(2, 6.2, 0); c.far = DF.lecternAt() === null && pr() === ""; stand(2, 7.3, 1.3); c.turned = DF.lecternAt() === null;
    stand(2, 7.3, Math.PI); c.away = DF.lecternAt() === null; stand(2, 7.3, 0); p.state = "attack"; DF.HUD.update(1 / 60); c.busy = pr() === ""; p.state = "free";
    // nor at the doorway, in the middle, or in another world
    stand(0, 7.3, 0); c.doorway = DF.lecternAt() === null; stand(0, 0, 0); c.middle = DF.lecternAt() === null && pr() === "";
    stand(2, 7.3, 0); if (!c.prompt) return { pass: false, why: "no prompt at the lectern", prompt: pr(), c }; press(); c.state = G.state === "climbs"; const x0 = p.x, z0 = p.z; await draw(); c.up = shown() && !$("scr-ledger").classList.contains("show") && !$("hud").classList.contains("show") && document.querySelectorAll(".scr.show").length === 1;
    c.still = p.state === "free" && Math.hypot(p.x - x0, p.z - z0) < 1e-6;
    await ready(); $("btnClimbsBack").click(); await draw(); c.back = G.state === "play" && !shown() && G.zone === "course" && Math.hypot(p.x - x0, p.z - z0) < 1e-6 && $("hud").classList.contains("show");
    // a jump pressed with it does not start as it opens
    stand(2, 7.3, 0); tap("jump"); press(); c.noJump = G.state === "climbs" && !p.air && p.jumpT === 0; await draw(); await shut();
    // the hall's lectern is the run ledger's, still
    DF.runsDrop(); DF.enterHub(); G.manual = true; const hl = G.world.lectern; stand(0, -31, Math.PI); c.hallPrompt = /Read the ledger/.test(pr()) && !/climbs/.test(pr()) && DF.lecternAt() === hl && hl.book === undefined;
    press(); c.hall = G.state === "ledger"; await draw(); c.hallUp = $("scr-ledger").classList.contains("show") && !shown(); await ready(); DF.ledgerClose(); await draw(); c.hallBack = G.state === "play"; DF.enterCourse(); cur();
    // a pad: the prompt names its button, which opens it
    ${PADS}
    try { stand(2, 7.3, 0); pad(-1); DF.PAD.setActive(true); DF.HUD.update(1 / 60); const A = DF.actKey("interact");
      c.padPrompt = pr() === A + " Read the climbs"; pad(5); run(1 / 60); c.pad = G.state === "climbs"; await draw(); pad(-1); await draw(); c.padUp = shown(); await ready(); padPress(1); await draw(); c.padBack = G.state === "play" && !shown(); }
    finally { unpad(); }
    if (DF.TOUCH.on) {
      // under touch the prompt is the layout's box, one line, and a tap on it opens the screen
      stand(2, 7.3, 0); await draw(); DF.HUD.update(1 / 60); const e = $("prompt"), b = e.getBoundingClientRect(), L = DF.TOUCH.layout.prompt, rg = document.createRange(); rg.selectNodeContents(e);
      const t = rg.getBoundingClientRect(), rs = [...rg.getClientRects()];
      c.tapText = pr() === "TAP Read the climbs"; c.fits = Math.abs(b.left - L.x) < 1 && Math.abs(b.top - L.y) < 1 && t.left >= b.left && t.right <= b.right && t.top >= b.top && t.bottom <= b.bottom && rs.every((q) => q.top < rs[0].bottom && q.bottom > rs[0].top) && e.scrollWidth <= e.clientWidth;
      const x = L.x + L.w / 2, y = L.y + L.h / 2; await __touch("touchStart", [{ id: 90, x, y }]); await draw(); run(1 / 60); await draw(); c.tapOpen = G.state === "climbs" && shown();
      await __touch("touchEnd", [{ id: 90, x, y }]); await sleep(150); await draw(); c.tapStays = G.state === "climbs" && shown(); await shut();
    } else c.touch = "a desktop page";
    return all(B(c), out);`),
  step("rows", `
    // from a made store the rows are, newest first and with the exact texts, each climb once: the date, the class or classes, the time, where it got to,
    // Best on the best of each layout and "of 6 sections" on those of the other layout
    wide(3); const X = climbs(), c = {}, out = {}, nm = (k) => DF.CLASSES[k].name, d = (day, hm) => day + " Nov, " + hm;
    c.opened = await open(X); const got = rows().map(rowText); out.got = got;
    const want = [[nm("mage"), d(25, "12:00") + " · Open, section 3", "3:41"], [nm("mage"), d(24, "08:00") + " · Section 5 · of 6 sections", "1:45"],
      [nm("assassin"), d(23, "08:00") + " · Finished · Best · of 6 sections", "6:50"], [nm("ranger"), d(22, "11:00") + " · Section 2", "2:30"],
      [nm("fighter") + ", " + nm("mage"), d(21, "10:00") + " · Finished", "10:40"], [nm("tanker"), d(20, "09:05") + " · Finished · Best", "8:20"]];
    c.texts = JSON.stringify(got) === JSON.stringify(want); c.six = got.length === 6;
    // every row a button of its own, the newest picked and in the list's own order, and the open climb among them by its place in time
    c.buttons = rows().every((r) => r.tagName === "BUTTON") && rows().filter((r) => r.classList.contains("sel")).length === 1 && rows()[0].classList.contains("sel") && rows()[0].hasAttribute("data-padfirst");
    c.bare = !scr.querySelector("h1") && !scr.querySelector(".sub") && !scr.querySelector(".lg-chip") && !$("scr-ledger").classList.contains("show");
    // the store is as it was read: the screen changed none of it
    c.untouched = JSON.parse(localStorage.getItem(KEY)).open.at === X.O.at && DF.climbsAll().length === 6;
    // each is there once, though the best is in the list twice over if it were not asked
    out.ats = rows().map((r) => DF.CB.list[+r.dataset.i].at); c.once = new Set(out.ats).size === out.ats.length;
    // the best of 50: a best that fell out of the newest 50 still shows, once, and marked, and the list is those 50 and it
    const old = mk({ at: when(1, 8, 0), done: true, sec: 3 }, [[100, 0], [100, 0], [100, 0]]); const more = []; for (let i = 0; i < 55; i++) more.push(mk({ at: when(2, 8, 0) + i * 60000, done: i % 2 === 0, sec: i % 2 === 0 ? 3 : 1 }, [[300 + i, 0], [i % 2 ? 0 : 400, 0], [i % 2 ? 0 : 500, 0]]));
    await shut(); await open({ ended: [old, ...more], open: null }); const rs = rows(), tagged = rs.filter((r) => /Best/.test(txt(r.querySelector(".b"))));
    out.n = rs.length; c.fifty = rs.length === 51 && tagged.length === 1 && DF.CB.list[+tagged[0].dataset.i].at === old.at && rs.filter((r) => DF.CB.list[+r.dataset.i].at === old.at).length === 1;
    c.last = rowText(rs[rs.length - 1])[1] === d(1, "08:00") + " · Finished · Best" && rowText(rs[rs.length - 1])[2] === "5:00";
    await shut();
    return all(B(c), out);`),
  step("one climb", `
    // a picked climb: the status, class, date and time at the head, and a line for each section of it with its name, time, the times it was sent back and
    // the best time of its layout: a dash where it was not reached; a section the tower of today does not know is "Section 3" of that climb, never a name
    wide(3); const X = climbs(), c = {}, out = {}, nm = names(), dash = "–"; await open(X);
    const pick = async (q) => { const i = DF.CB.list.findIndex((o) => o.at === q.at); DF.climbsPick(i); await draw(); return head(); };
    let h = await pick(X.P); out.P = [h, lines()];
    c.headP = JSON.stringify(h) === JSON.stringify({ kick: "Finished", cls: "Tanker", meta: "20 Nov 2026 · Best", time: "8:20.4" });
    // the best of a section is the least ever in it, of every climb of the layout that finished it, the open one's too
    c.linesP = JSON.stringify(lines()) === JSON.stringify([[nm[0], "2:30.1", "0", "2:00.5"], [nm[1], "3:20.2", "1", "1:10.0"], [nm[2], "2:30.1", "2", "2:30.1"]]);
    h = await pick(X.R); out.R = [h, lines()];
    c.headR = h.kick === "Section 2" && h.cls === "Ranger" && h.meta === "22 Nov 2026" && h.time === "2:30.5";
    // the section being climbed has its time so far; the one after it was not reached
    c.linesR = JSON.stringify(lines()) === JSON.stringify([[nm[0], "2:00.5", "1", "2:00.5"], [nm[1], "0:30.0", "0", "1:10.0"], [nm[2], dash, dash, "2:30.1"]]);
    h = await pick(X.O); out.O = [h, lines()];
    c.headO = h.kick === "Open, section 3" && h.cls === "Mage" && h.time === "3:41.2";
    c.linesO = JSON.stringify(lines()) === JSON.stringify([[nm[0], "2:10.9", "0", "2:00.5"], [nm[1], "1:10.0", "1", "1:10.0"], [nm[2], "0:20.3", "0", "2:30.1"]]);
    h = await pick(X.Q); out.Q = [h, lines()]; c.headQ = h.cls === "Fighter, Mage" && h.kick === "Finished" && h.meta === "21 Nov 2026";
    // another layout: its own sections, those it knows by name and the rest by their number in it; the best of its own layout, not today's
    h = await pick(X.S); out.S = [h, lines()];
    c.headS = h.kick === "Finished · of 6 sections" && h.cls === "Assassin" && h.meta === "23 Nov 2026 · Best" && h.time === "6:50.3";
    c.linesS = JSON.stringify(lines()) === JSON.stringify([[nm[0], "1:00.0", "0", "0:10.0"], ["Section 2", "1:10.0", "0", "0:20.0"], ["Section 3", "1:20.0", "0", "0:30.0"], ["Section 4", "1:30.0", "1", "0:40.0"], ["Section 5", "0:50.3", "0", "0:50.3"], ["Section 6", "1:00.0", "0", "1:00.0"]]);
    h = await pick(X.T); out.T = [h, lines()]; c.headT = h.kick === "Section 5 · of 6 sections";
    c.linesT = JSON.stringify(lines().map((l) => l.slice(0, 3))) === JSON.stringify([[nm[0], "0:10.0", "0"], ["Section 2", "0:20.0", "0"], ["Section 3", "0:30.0", "0"], ["Section 4", "0:40.0", "0"], ["Section 5", "0:05.0", "0"], ["Section 6", dash, dash]]);
    // a header over the columns, and a name never read from an id the page does not know
    c.heading = [...document.querySelectorAll("#cbGrid .lg-st.head")].length === 1 && !/x1|x5/.test($("cbGrid").textContent);
    // a narrow screen shows the climb in place of the list, with the way back to it
    const narrow = matchMedia("(max-height: 420px), (max-width: 760px)").matches; c.one = scr.classList.contains("one") && (!narrow || (!seen($("cbList")) && seen($("btnClimbsList"))));
    $("btnClimbsList").click(); c.list = narrow ? !scr.classList.contains("one") : true;
    return all(B(c), out);`),
  step("the columns line up", `
    // the heads over the section lines' numbers: each column's right edge is the same in the head and in every line, at each font size they are set in
    wide(3); const c = {}, out = {}; await open(climbs()); DF.climbsPick(0); await draw();
    const edges = (l) => [...l.children].map((e) => Math.round(e.getBoundingClientRect().right * 10) / 10), head0 = edges(scr.querySelector("#cbGrid .lg-st.head")), ls = [...scr.querySelectorAll("#cbGrid .lg-st:not(.head)")].map(edges);
    out.head = head0; out.lines = ls; c.rows = ls.length > 0 && ls.length === DF.CB.list[0].secs.length; c.right = ls.every((l) => [1, 2, 3].every((k) => Math.abs(l[k] - head0[k]) <= 0.6));
    await shut();
    return all(B(c), out);`),
  step("an open climb of another layout", `
    // an open climb of another layout cannot be carried on, so it reads as the unfinished climb it is, with its sections' count, and not as the open one
    wide(3); const c = {}, out = {}, O2 = mk({ at: when(26, 9, 0), lay: LAY - 1, cls: ["mage"], sec: 2, ids: OLD }, [[10, 0], [20, 0], [5, 0], [0, 0], [0, 0], [0, 0]]), X = climbs();
    c.opened = await open({ ended: X.ended, open: O2 }); out.rows = rows().map(rowText); out.head = head();
    const row = rows().find((r) => DF.CB.list[+r.dataset.i].at === O2.at);
    c.row = !!row && txt(row.querySelector(".b")).endsWith("Section 3 · of 6 sections") && !/Open/.test(txt(row.querySelector(".b")));
    c.head = /^Section 3 · of 6 sections$/.test(out.head.kick);
    // and today's open climb still does
    await shut(); c.opened2 = await open({ ended: X.ended, open: X.open }); const mine = rows().find((r) => DF.CB.list[+r.dataset.i].at === X.open.at);
    c.mine = !!mine && /Open, section 3/.test(txt(mine.querySelector(".b"))) && !/of 6/.test(txt(mine.querySelector(".b")));
    return all(B(c), out);`),
  step("empty", `
    // with nothing kept it says so, with Back under it in the middle of the screen
    stock(); const c = {}; c.opened = await open(null);
    c.line = txt($("cbList")) === "No climbs yet." && rows().length === 0 && DF.CB.sel === null;
    c.body = !seen(scr.querySelector(".lg-body")) && seen($("btnClimbsBack")) && !seen($("btnClimbsList"));
    const rg = document.createRange(); rg.selectNodeContents(scr.querySelector(".lg-none")); const t = rg.getBoundingClientRect(), b = $("btnClimbsBack").getBoundingClientRect(), mid = (r) => (r.left + r.right) / 2;
    c.centred = Math.abs(mid(t) - innerWidth / 2) < 2 && Math.abs(mid(b) - innerWidth / 2) < 2 && b.top >= t.bottom && b.top - t.bottom < 48 && Math.abs((t.top + b.bottom) / 2 - innerHeight / 2) < 4;
    DF.climbsPick(0); c.calm = DF.CB.sel === null && rows().length === 0;
    // a store of a later build is read as empty, and so is one that is not JSON
    await shut(); for (const raw of ['{"v":2,"open":null,"climbs":[],"best":{}}', "not json"]) { DF.climbsDrop(); localStorage.setItem(KEY, raw); await open(); c[raw.slice(0, 6)] = txt($("cbList")) === "No climbs yet."; await shut(); }
    return all(B(c));`),
  step("a broken store", `
    // climbs with missing and wrong-typed fields are left out, the ones that can be used are shown, and what is a name in one is shown as text: no error, no element made
    wide(3); const bad = "<img src=x onerror=window.__x=1>", good = mk({ at: when(5, 5, 5), cls: [bad], done: true, sec: 3, ids: [bad, "b", "c"] }, [[10, 0], [20, 0], [30, 0]]), fine = mk({ at: when(6, 6, 6), done: true, sec: 3 }, [[1, 0], [2, 0], [3, 0]]);
    const x = (o) => ({ ...fine, at: when(7, 7, 7) + Object.keys(o).length * 1000 + Math.floor(Math.random() * 500), ...o }), c = {}, out = {}; delete window.__x;
    const store = { v: 1, open: { v: 1, at: "x", secs: 5 }, climbs: [null, 5, "s", [], {}, { v: 1 }, good, fine, x({ secs: "no" }), x({ t: 1e308 }), x({ secs: [{ id: "a", t: 1e308, backs: 0 }, { id: "b", t: 1, backs: 0 }, { id: "c", t: 1, backs: 0 }] }), x({ secs: [{ id: "a", t: 1, backs: 1e308 }, { id: "b", t: 1, backs: 0 }, { id: "c", t: 1, backs: 0 }] }), x({ t: "9" }), x({ done: "yes" }), x({ sec: 9 }), x({ n: 2 }), x({ cls: [] }), x({ cls: [7] }), x({ lay: "a" }), x({ at: NaN }), x({ secs: [{ id: "a", t: -1, backs: 0 }, { id: "b", t: 1, backs: 0 }, { id: "c", t: 1, backs: 0 }] }), x({ secs: [null, null, null] })],
      best: { 1: { climb: { junk: 1 }, secs: { s: "no", [bad]: 5 } }, [LAY]: { climb: null, secs: { [DF.TOWER_SECTIONS[0].id]: 1e308 } }, x: null, 2: 7 } };
    DF.climbsDrop(); localStorage.setItem(KEY, JSON.stringify(store)); let threw = false, inf = false;
    try { c.opened = await open(); DF.climbsPick(DF.CB.list.findIndex((o) => o.at === good.at)); await draw(); out.head = head(); out.lines = lines(); for (const i of DF.CB.list.keys()) { DF.climbsPick(i); await draw(); inf = inf || /Infinity|NaN|[0-9]e[+]/.test(scr.textContent); } } catch (e) { threw = String(e); }
    c.noThrow = threw === false; c.noInfinity = inf === false && DF.CB.list.length === 2; out.threw = threw; out.rows = rows().map(rowText);
    c.usable = rows().length === 2 && rows().every((r) => /^\\d+ Nov, \\d\\d:\\d\\d · Finished/.test(txt(r.querySelector(".b"))));
    c.text = rows().some((r) => txt(r.querySelector(".a")) === bad) && out.head.cls === bad && !scr.querySelector("img") && !$("cbGrid").querySelector("img");
    // the section of an id that is not the tower's has its number, whatever its id said
    c.names = out.lines.length === 3 && out.lines[0][0] === "Section 1" && out.lines[1][0] === "Section 2" && out.lines[2][0] === "Section 3";
    await sleep(300); c.none = window.__x === undefined && !document.querySelector("img[src='x']");
    // the store the screen made nothing of is left as it was found
    c.kept = JSON.parse(localStorage.getItem(KEY)).climbs.length === store.climbs.length;
    return all(B(c), out);`),
  step("the press", `
    // as the run ledger's: for ENTER_GUARD (350 ms) after it opens nothing on it is taken and a press inside it starts the guard again; a tap or click that
    // began before it opened takes nothing however long it was held; past the guard the same press picks the row and Back closes
    wide(3); const X = climbs(), c = {}, narrow = matchMedia("(max-height: 420px), (max-width: 760px)").matches;
    ${PADS}
    const mid = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }; let tid = 70;
    // the guard's 350 ms is the page's clock, which this step holds and moves by hand (a tap through the protocol takes 350 ms on the largest screens, and a frame
    // as long), so that the guard's restart is checked the same on every device: tick(ms) is time passing
    let T = performance.now(); performance.now = () => T; const tick = (ms) => { T += ms; };
    const shutT = async () => { if (G.state === "climbs") { tick(420); DF.climbsClose(); await draw(); } };
    const poke = async (e) => { const [x, y] = mid(e); if (DF.TOUCH.on) { const k = tid++; await __touch("touchStart", [{ id: k, x, y }]); await __touch("touchEnd", [{ id: k, x, y }]); await sleep(150); } else await __click(x, y); };
    const quiet = () => G.state === "climbs" && shown() && DF.CB.sel === DF.CB.list[DF.CB.list.length - 1].at && DF.CB.one === false;
    try {
      await open(X, false); const t0 = T, row = rows()[2], i = +row.dataset.i;
      await poke(row); c.row = quiet();
      if (!DF.TOUCH.on) { row.focus(); await __key("Enter"); c.enter = quiet(); row.blur(); document.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", bubbles: true })); c.esc = quiet(); }
      pad(-1); pad(-1); padPress(0); c.a = quiet(); padPress(1); c.b = quiet();
      if (DF.TOUCH.on) { dispatchEvent(new PopStateEvent("popstate")); c.touchBack = quiet(); }
      await poke($("btnClimbsBack")); c.back = quiet();
      // a press inside the guard starts it again: 200 ms on, and 200 ms more (400 after it opened), it still takes nothing
      tick(200); await poke(row); c.again = quiet(); tick(200); await poke(row); c.restart = quiet() && T - t0 >= 400;
      tick(420); await poke(row); c.after = G.state === "climbs" && DF.CB.sel === DF.CB.list[i].at && DF.CB.one === true;
      if (narrow) { await poke($("btnClimbsList")); c.listBack = DF.CB.one === false; }
      await poke($("btnClimbsBack")); c.closed = G.state === "play" && !shown();
      // DF.climbsClose keeps the guard too
      await open(X, false); DF.climbsClose(); c.direct = G.state === "climbs" && shown(); tick(420); DF.climbsClose(); c.directLater = G.state === "play" && !shown();
      // a finger down on the prompt before it opened, held past the guard and let go over a row: that click is not the row's
      if (DF.TOUCH.on) {
        const L = DF.TOUCH.layout.prompt; for (const at0 of [0.5, 0.2]) { stock(X.ended, X.open); DF.enterCourse(); cur(); stand(2, 7.3, 0); await draw();
          const x = L.x + L.w / 2, y = L.y + L.h * at0, k = tid++; await __touch("touchStart", [{ id: k, x, y }]); await draw(); run(1 / 60); await draw(); const was0 = shown();
          tick(420); await __touch("touchEnd", [{ id: k, x, y }]); await sleep(150); await draw();
          c["held " + at0] = was0 && G.state === "climbs" && shown() && quiet(); await shutT(); }
      } else {
        // a mouse bound to Interact: pressed on the canvas where a row will lie, held 420 ms and let go over it, then a click after
        const bound = DF.BIND.interact;
        try { stock(X.ended, X.open); DF.enterCourse(); cur(); stand(2, 7.3, 0); DF.BIND.interact = "Mouse0"; await open(X, false); tick(420); const rb = rows()[3].getBoundingClientRect(), x = rb.left + rb.width / 2, y = rb.top + rb.height / 2, i3 = +rows()[3].dataset.i; DF.climbsClose(); await draw();
          stand(2, 7.3, 0); await draw(); const m = { onCanvas: document.elementFromPoint(x, y) === cv }; await __mouseDown(x, y); run(1 / 60); await draw(); m.shown = G.state === "climbs" && shown(); m.over = !!document.elementFromPoint(x, y).closest(".lg-row");
          tick(420); await __mouseUp(x, y); await sleep(50); await draw(); m.quiet = G.state === "climbs" && shown() && quiet();
          await __click(x, y); await draw(); m.pick = DF.CB.sel === DF.CB.list[i3].at; c.mouse = Object.values(m).every(Boolean); }
        finally { DF.BIND.interact = bound; DF.keys.Mouse0 = false; await shutT(); }
      }
    } finally { delete performance.now; unpad(); }
    return all(B(c));`),
  step("back", `
    // Back leaves it to play in the same spot: the button, Esc (no lock asked), a controller's B and the touch Back gesture; Space, the dodge, does nothing and nor does its keyup
    wide(3); const X = climbs(), c = {}, out = {}; const key = (code) => dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true }));
    const back = () => G.state === "play" && !shown() && G.zone === "course" && $("hud").classList.contains("show") && document.querySelectorAll(".scr.show").length === 0;
    ${PADS}
    try {
      await open(X); $("btnClimbsBack").click(); c.button = back() && $("btnClimbsBack").hasAttribute("data-back") && txt($("btnClimbsBack")) === "Back";
      if (!DF.TOUCH.on) {
        await open(X); const e = new KeyboardEvent("keydown", { code: "Space", bubbles: true, cancelable: true }); dispatchEvent(e); c.space = G.state === "climbs" && shown() && e.defaultPrevented;
        // the focused row is not pressed by Space's keyup, which a browser may do with its keydown held back
        rows()[1].focus(); const ku = new KeyboardEvent("keyup", { code: "Space", bubbles: true, cancelable: true }); dispatchEvent(ku); c.spaceUp = ku.defaultPrevented && G.state === "climbs" && DF.CB.one === false;
        const asked = { n: 0 }; cv.requestPointerLock = () => { asked.n++; return Promise.reject(new Error("test")); }; key("Escape"); c.esc = back() && asked.n === 0; cv.requestPointerLock = () => Promise.reject(new Error("test"));
      }
      await open(X); pad(-1); pad(-1); padPress(1); c.b = back();
      if (DF.TOUCH.on) { await open(X); dispatchEvent(new PopStateEvent("popstate")); c.touchBack = back(); }
      // a world that goes under it takes it away, and the state is play in the new one; core opens it by its state, the frame loop shows it
      await open(X); DF.enterHub(); G.manual = true; await draw(); c.swap = G.state === "play" && !shown() && document.querySelectorAll(".scr.show").length === 0 && $("hud").classList.contains("show");
      DF.enterCourse(); cur(); G.state = "climbs"; await draw(); c.core = shown() && !$("hud").classList.contains("show") && rows().length === 6;
      DF.enterCourse(); G.manual = true; await draw(); c.reset = G.state === "play" && !shown();
      // solo the game stands still under it
      await open(X); const t0 = G.t; G.manual = false; await draw(); await draw(); G.manual = true; c.stands = G.t === t0 && G.state === "climbs" && shown(); await shut();
    } finally { unpad(); }
    return all(B(c), out);`),
  step("by the pad and the keys", `
    // a controller walks the list (down, up, A picks and the focus stays on the row), and the keyboard's Tab and Enter do the same; the focus comes back to the row after a redraw
    wide(3); const X = climbs(), c = {}, narrow = matchMedia("(max-height: 420px), (max-width: 760px)").matches; ${PADS}
    const onRow = () => (DF.PAD.focus && DF.PAD.focus.classList.contains("lg-row") ? rows().indexOf(DF.PAD.focus) : -1);
    try {
      c.opened = await open(X); pad(-1); pad(-1); c.first = onRow() === 0;
      padPress(13); c.down = onRow() === 1; padPress(13); c.down2 = onRow() === 2; padPress(12); c.up = onRow() === 1;
      padPress(0); const r1 = rows()[1]; c.a = DF.CB.sel === DF.CB.list[+r1.dataset.i].at && r1.classList.contains("sel");
      if (narrow) { c.runs = DF.PAD.focus === $("btnClimbsList"); padPress(0); }
      c.kept = onRow() === 1;
    } finally { unpad(); }
    if (!DF.TOUCH.on) { await shut(); await open(X); const r = rows()[3]; r.focus(); await __key("Enter"); c.enter = DF.CB.sel === DF.CB.list[+r.dataset.i].at && document.activeElement === rows()[3]; }
    return all(B(c));`),
  step("it fits and scrolls", `
    // on this screen, whatever its size: no button under 44 px under touch, nothing past its sides, and a list or a climb longer than it scrolls with Back in view
    wide(80); const X = climbs(), c = {}, out = {}; await open(X); out.vp = [innerWidth, innerHeight];
    c.tall = !DF.TOUCH.on || short().length === 0; c.fits = outside().length === 0 && scr.scrollWidth <= scr.clientWidth; out.outside = outside();
    // sixty rows: the list scrolls in its own box and Back stays on the screen
    const many = []; for (let i = 0; i < 60; i++) many.push(mk({ at: when(2, 8, 0) + i * 60000, done: true, sec: DF.TOWER_SECTIONS.length }, DF.TOWER_SECTIONS.map(() => [10 + i, 0])));
    await shut(); await open({ ended: many, open: null }); const L = $("cbList"); c.scrolls = L.scrollHeight > L.clientHeight && getComputedStyle(L).overflowY === "auto";
    L.scrollTop = 400; c.scrolled = L.scrollTop > 0; const bb = $("btnClimbsBack").getBoundingClientRect(); c.backIn = bb.top >= 0 && bb.bottom <= innerHeight + 0.5 && bb.left >= 0 && bb.right <= innerWidth + 0.5;
    // a climb of many sections, more than any screen holds: all its lines, the body scrolls to the last and Back is still there
    DF.climbsPick(0); await draw(); const bd = scr.querySelector(".lg-body"), n = lines().length; c.many = n === DF.TOWER_SECTIONS.length;
    c.bodyScrolls = bd.scrollHeight > bd.clientHeight && getComputedStyle(bd).overflowY === "auto"; bd.scrollTop = bd.scrollHeight; c.scrolledDown = bd.scrollTop > 0; const last = [...document.querySelectorAll("#cbGrid .lg-st:not(.head)")].pop().getBoundingClientRect(), bd2 = bd.getBoundingClientRect();
    c.lastIn = last.bottom <= bd2.bottom + 1 && last.top >= bd2.top - 1; c.fitsOne = outside().length === 0 && scr.scrollWidth <= scr.clientWidth; out.body = [bd.scrollHeight, bd.clientHeight];
    c.tallOne = !DF.TOUCH.on || short().length === 0; await shut();
    // opened again it is at the newest climb, in view, as it was the first time: nothing is left scrolled from the last time, in the list or in the climb
    await open({ ended: many, open: null }); const L2 = $("cbList"), bd3 = scr.querySelector(".lg-body"), sel = L2.querySelector(".lg-row.sel"), lr = L2.getBoundingClientRect(), sr = sel.getBoundingClientRect();
    c.reopenList = L2.scrollTop === 0 && sr.top >= lr.top - 1 && sr.bottom <= lr.bottom + 1 && +sel.dataset.i === DF.CB.list.length - 1; c.reopenBody = bd3.scrollTop === 0; out.reopen = [L2.scrollTop, bd3.scrollTop];
    await shut();
    return all(B(c), out);`),
  { ...step("the lectern seen", `
    // the prompt over the lectern's book, seen from beside the player, who stands to its right: the desk and the open book on the block, the doorway beside it
    stock(); DF.enterCourse(); cur(); stand(3.4, 7.3, 0); cam.pitch = 0.3; for (let i = 0; i < 60; i++) DF.camUpdate(1 / 60); DF.HUD.update(1 / 60); DF.render();
    return { pass: DF.lecternAt() === w.lectern && /Read the climbs/.test(pr()), prompt: pr() };`, "t77-lectern"), wait: 700 },
  { ...step("the list", `
    wide(3); const X = climbs(); await open(X); const i = DF.CB.list.findIndex((o) => o.at === X.P.at); DF.climbsPick(i); DF.CB.one = false; DF.climbsRender(); await draw();
    return { pass: shown() && rows().length === 6 && rows().filter((r) => r.classList.contains("sel")).length === 1, rows: rows().map(rowText) };`, "t77-list"), wait: 700 },
  { ...step("one climb, to look at", `
    // the climb with the most to show, as a narrow screen shows it: instead of the list, with the way back to it
    wide(3); const X = climbs(); await open(X); DF.climbsPick(DF.CB.list.findIndex((o) => o.at === X.R.at)); await draw();
    return { pass: shown() && head().kick === "Section 2" && lines().length === 3, head: head(), lines: lines() };`, "t77-narrow"), wait: 700 },
];
