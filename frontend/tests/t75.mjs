// The Lava Tower's climbs that are kept, and the question asked on coming back
// (docs/notes/height.md, "The Lava Tower"): the store (06p_climbs.js), the saves, the tower's
// doorway and the question it asks (state "climb"), the doorways out, the class on a climb, a
// layout or a store that cannot be used, and a page loaded again.
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t75.mjs node frontend/test.mjs smoke
// Also on the phones: DEVICE=<id> (frontend/tests/devices.mjs), where the Back gesture and the
// fit of the question are read. Then look at frontend/shots/t75-question.png (the question over
// the tower's doorway: the climb's place and time in a sentence, three buttons in a row, none
// under where the mouse comes back at the left) on the desktop and on the smallest phone.
// The tower grows to six sections by the end of this branch: a step that needs more
// puts down copies of the first at the end of DF.TOWER_SECTIONS for its length (wide(n)), and
// the next step takes them off. None writes out a count of sections.
import { jstep } from "./lib/jump.mjs";
import { K as COURSE } from "./lib/course.mjs";

// wide(n) makes the tower n sections or more. fresh() leaves nothing kept, the key and what the
// page has read of it. tower(opts) enters the tower (the real one, of DF.TOWER_SECTIONS) and
// put(q, dy), leave(hz) and atPadOf(i) are t74's. climb2() is a climb to landing 2 with one
// send-back and 0.3 s on it, rec() its time and counts as a climb has them, and leaveKept()
// leaves by the way the pause screen's button does and returns rec() from before. opened()
// is all that, from nothing, ending with the climb kept. walkIn() stands the player in the
// tower's doorway in the test world and takes a step, shown() waits for the question's screen,
// answer(a) waits out its guard and answers. B coerces a step's checks to booleans.
const K = COURSE + `
  const N0 = (window.__t75n ??= DF.TOWER_SECTIONS.length); DF.TOWER_SECTIONS.length = N0;
  const wide = (n) => { while (DF.TOWER_SECTIONS.length < n) DF.TOWER_SECTIONS.push({ ...DF.TOWER_SECTIONS[0], id: "t75-" + DF.TOWER_SECTIONS.length, name: DF.TOWER_SECTIONS.length + 1 + " Stones" }); return DF.TOWER_SECTIONS.length; };
  DF.setClass("tanker");
  const N = () => DF.TOWER_SECTIONS.length, KEY = DF.CLIMBS_KEY, LAY = DF.TOWER.lay;
  const raw = () => localStorage.getItem(KEY), store = () => JSON.parse(raw());
  // out of any tower first: a world that goes keeps its climb (resetRun), and that is to go before the store is cleared
  const fresh = () => { still(); DF.enterCourse(); cur(); C = null; DF.climbsDrop(); sessionStorage.removeItem("t75"); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), draw = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const scr = () => document.getElementById("scr-climb"), $ = (id) => document.getElementById(id), B = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, !!v]));
  const shown = async () => { for (let i = 0; i < 40 && !scr().classList.contains("show"); i++) await draw(); return scr().classList.contains("show"); };
  let C = G.climb;
  const tower = (opts, made) => { still(); DF.enterTower(opts, made); DF.show("play"); cur(); C = G.climb; return w.tower; };
  const put = (q, dy = 0) => { at(q.pad.x, q.y + dy, q.pad.z, q.pad.yaw); p.state = "free"; p.vx = p.vz = 0; if (dy) { p.air = true; p.state = "air"; } };
  const leave = (hz = 60) => { down("fwd"); let i = 0; while (!DF.towerOff(p) && i++ < 4 * hz) step(hz); still(); return i; };
  const atPadOf = (i) => { const q = w.tower.lands[i].pad; return near(p.x, q.x) && near(p.z, q.z) && p.y === q.y && !p.air && p.state === "free" && near(p.yaw, q.yaw); };
  const waits = (i) => C.lava.y === w.tower.lands[i].y - DF.LAVA.under && C.lava.on === false;
  const rec = () => ({ t: C.t, at: C.at, began: C.began, backs: C.secs.map((s) => s.backs).join(), cls: C.cls.join() });
  // the lava eases to its place for 1.5 s after a landing is taken, and a height put on it then is overwritten: the send-back waits for it
  const climb2 = () => { const T = tower(); leave(); step(); put(T.lands[0]); run(0.7); put(T.lands[1]); step(); run(1.6); C.lava.y = p.y; step(); cur(); leave(); step(); put(T.lands[2]); step(); run(0.3); return T; };
  const leaveKept = () => { const r = rec(); DF.towerLeave(); cur(); C = null; return r; };
  const opened = () => { wide(3); fresh(); climb2(); return leaveKept(); };
  const way = (to) => w.ways.find((q) => q.to === to);
  const walkIn = () => { still(); DF.enterCourse(); DF.show("play"); cur(); C = null; const q = way("tower"); at(q.x, 0, q.z, q.yaw + Math.PI); G.course.came = false; p.state = "free"; step(); return q; };
  const answer = async (a) => { await sleep(400); DF.climbAnswer(a); cur(); C = G.climb; };
  const clock = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  // a climb as the store keeps it, of the tower as it is made now, at its landing sec
  const mk = ({ i = 0, ...o } = {}) => { const n = N(), ids = DF.TOWER_SECTIONS.map((s) => s.id); return { v: 1, at: 1e12 + i, lay: LAY, n, cls: ["tanker"], t: 5, done: false, sec: 1, secs: ids.map((id, k) => ({ id, t: k < 1 ? 5 : 0, backs: 0 })), ...o }; };
  // a whole climb of what the tower has, with a second on each section
  const play = () => { const T = tower(); leave(); step(); put(T.lands[0]); run(1); for (let i = 1; i <= N(); i++) { put(T.lands[i]); step(); run(1); } return rec(); };
`;
const step = (name, body, shot) => jstep(name, K + body, shot);

export default [
  step("kept", `
    wide(3); fresh(); const c = {}, out = {}; let T = tower();
    // none before the foot is left, however long they stand there
    run(3); c.standing = raw() === null && C.t === 0;
    leave(); step(); put(T.lands[0]); run(0.7); c.notYet = raw() === null && C.t > 0.6;
    // at each checkpoint, to the digit
    put(T.lands[1]); step(); let o = store().open; c.checkpoint = o.sec === 1 && o.t === C.t && o.secs[0].t === C.secs[0].t;
    run(1.6); C.lava.y = p.y; step(); cur(); o = store().open; c.sentBack = o.sec === 1 && o.t === C.t && o.secs[1].backs === 1;
    leave(); step(); put(T.lands[2]); step(); run(0.3); const r = leaveKept(); o = store().open;
    c.shape = Object.keys(store()).sort().join() === "best,climbs,open,v" && store().v === 1 && store().climbs.length === 0;
    c.open = o.v === 1 && o.sec === 2 && o.n === N() && o.lay === LAY && o.done === false && Array.isArray(o.secs) && o.secs.length === N() && o.secs.every((s, i) => s.id === T.secs[i].id);
    c.time = Math.abs(o.t - r.t) < 0.001 && Math.abs(o.secs.reduce((t, s) => t + s.t, 0) - o.t) < 1e-9; c.backs = o.secs.map((s) => s.backs).join() === r.backs && r.backs.startsWith("0,1,0");
    c.cls = o.cls.join() === "tanker"; c.at = o.at === r.began && Math.abs(o.at - Date.now()) < 60000;
    c.api = DF.climbOpen().at === o.at && DF.climbsAll().length === 1 && DF.climbsAll()[0].at === o.at;
    // what was finished counts for its section's best, and a section that was not does not: sections 1 and 2 of the climb are, the third is not
    const b = DF.climbBest(LAY); c.best = !!b && b.climb === null && Object.keys(b.secs).join() === T.secs[0].id + "," + T.secs[1].id && b.secs[T.secs[0].id] === o.secs[0].t && b.secs[T.secs[1].id] === o.secs[1].t;
    out.key = raw().length;
    return all(B(c), out);`),
  step("every five seconds", `
    // a climb under way is kept every 5 s of its timer, at any rate, so that a page that goes away loses no more than that
    const c = {}, out = {}; wide(2);
    for (const hz of [30, 60, 120]) { fresh(); const T = tower(); leave(hz); step(hz); put(T.lands[0]); let worst = 0; const seen = new Set();
      run(12, () => { const s = raw() && store().open; if (s) seen.add(s.t); worst = Math.max(worst, C.t - (s ? s.t : 0)); }, hz);
      out[hz] = [worst, [...seen]]; c["short " + hz] = worst <= 5 + 1 / hz + 1e-9 && seen.size === 2 && [...seen].every((t) => near(t % 5, 0, 1 / hz + 1e-9) || near(t % 5, 5, 1 / hz + 1e-9)); }
    return all(B(c), out);`),
  step("a hidden page and a closed one", `
    // as the page is hidden, or closed (pagehide), the climb is kept as it stands; a practice is not, nor is one that has not left the foot
    const c = {}; wide(2); fresh(); let T = tower(); const hide = () => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; };
    hide(); window.dispatchEvent(new Event("pagehide")); c.foot = raw() === null;
    leave(); step(); put(T.lands[0]); run(2); c.unsaved = raw() === null; hide(); c.hidden = store().open.t === C.t && C.t > 1.9;
    run(1); c.later = store().open.t < C.t; window.dispatchEvent(new Event("pagehide")); c.closed = store().open.t === C.t;
    fresh(); T = tower({ practice: true }); leave(); step(); run(1); hide(); window.dispatchEvent(new Event("pagehide")); c.practice = raw() === null;
    fresh(); T = tower(); leave(); step(); run(1); DF.enterCourse(); cur(); c.world = store().open.t > 0.9 && G.climb === null;
    return all(B(c));`),
  step("a fresh page, before", `
    // a climb to landing 2, 1 s more on it, and the page is closed: the next step is in the page that loads again
    const c = {}; const n = wide(3); fresh(); climb2(); run(1); const was = rec(); sessionStorage.setItem("t75", JSON.stringify({ n, ...was }));
    c.short = C.t - store().open.t > 0.9 && C.t - store().open.t <= 5 && C.t < 5; c.sec = was.at === 2;
    return all(B(c), { was });`),
  { ...step("a fresh page", `
    const c = {}, out = {}, X = JSON.parse(sessionStorage.getItem("t75")); wide(X.n); const o = store().open;
    c.loaded = N() === X.n && G.climb === null;
    // pagehide kept it as it stood, to the digit; the 5 s of the timer are the least that is promised
    c.saved = !!o && o.sec === X.at && X.t - o.t <= 5 && o.t === X.t && o.secs.map((s) => s.backs).join() === X.backs;
    walkIn(); c.asked = G.state === "climb" && !!G.askClimb; c.screen = await shown();
    const q = $("climbQ").textContent; out.q = q; c.text = q.includes("section " + (X.at + 1) + " of " + X.n) && q.includes(clock(X.t));
    await answer("on"); c.in = G.state === "play" && !!C && !!w.tower && G.zone === "course";
    c.place = C.at === X.at && atPadOf(X.at) && waits(X.at) && C.live === false && C.practice === false;
    c.same = C.t === X.t && C.secs.map((s) => s.backs).join() === X.backs && C.began === o.at && C.cls.join() === X.cls && C.secs.every((s, i) => s.id === w.tower.secs[i].id);
    run(1); c.held = C.t === X.t && waits(X.at); leave(); step(); step(); c.goes = C.live === true && C.t > X.t && C.lava.on === true;
    // kept as the same climb
    DF.towerLeave(); cur(); c.one = DF.climbsAll().length === 1 && store().open.at === o.at && store().open.t > X.t;
    return all(B(c), out);`), reload: true },
  step("start again", `
    const c = {}, out = {}; const was = opened(), old = store().open; walkIn(); c.asked = G.state === "climb"; c.screen = await shown(); await answer("new");
    c.old = DF.climbsAll().length === 1 && DF.climbsAll()[0].at === old.at && DF.climbsAll()[0].done === false && DF.climbsAll()[0].sec === 2 && DF.climbsAll()[0].t === old.t && store().open === null && store().climbs.length === 1;
    c.new = G.state === "play" && !!C && C.at === 0 && C.t === 0 && C.live === false && C.began > old.at && atPadOf(0) && C.practice === false && C.secs.every((s) => s.t === 0 && s.backs === 0) && C.cls.join() === "tanker";
    // nothing is written for it until the foot is left, then it is open and the old one stays ended
    c.unwritten = store().open === null; leave(); step(); run(0.5); const r = leaveKept();
    const all_ = DF.climbsAll(); out.secs = all_.map((q) => q.sec); c.both = all_.length === 2 && all_[0].at === old.at && all_[1].at === r.began && all_[1].sec === 0 && store().open.at === r.began && store().climbs[0].at === old.at;
    c.api = DF.climbOpen().at === r.began;
    return all(B(c), out);`),
  step("stay out", `
    const c = {}, out = {}; opened(); const q = walkIn(), tw = w; c.asked = G.state === "climb"; c.screen = await shown(); const yaw = p.yaw, lock = p.lock;
    await answer("out"); c.play = G.state === "play" && G.askClimb === null && G.climb === null && G.world === tw && !w.tower && G.zone === "course" && C === null;
    c.kept = !!DF.climbOpen() && DF.climbsAll().length === 1;
    step(); c.dodge = p.state === "dodge" && p.dFree === true; c.facing = p.yaw === yaw && p.lock === lock;
    // thrown out of the doorway the way it faces, clear of its reach, and not asked on the way
    run(0.6); c.free = p.state === "free" && !DF.wayUnder(w, p) && Math.hypot(p.x - q.x, p.z - q.z) > DF.COURSE_WAY.near + 1; out.out = [p.x, p.z]; c.quiet = G.state === "play" && G.world === tw && G.askOff === false && G.askClimb === null;
    c.way = (p.z - q.z) * Math.cos(q.yaw) + (p.x - q.x) * Math.sin(q.yaw) > 1;
    // back in the doorway at once, before they were out of it, asks nothing; once out of it and in again it asks
    at(q.x, 0, q.z); p.state = "free"; G.askOff = true; run(0.5); c.still = G.state === "play" && G.world === tw;
    at(q.x, 0, q.z - 4); p.state = "free"; step(); c.cleared = G.askOff === false; at(q.x, 0, q.z); p.state = "free"; step(); c.again = G.state === "climb";
    return all(B(c), out);`),
  step("stay out, from every side", `
    // the dodge itself carries them out, with nothing done, from any way in: the doorway asks again only when they walk in again
    const c = {}, out = {}; opened();
    for (const [k, yaw] of [["from the front", 0], ["from behind", Math.PI], ["from the side", 1.2]]) { const q = walkIn(), tw = w; at(q.x, 0, q.z, yaw); p.state = "free"; step(); c[k + " asked"] = G.state === "climb"; await shown(); await answer("out");
      run(1.5); out[k] = [p.x - q.x, p.z - q.z]; c[k] = G.state === "play" && G.world === tw && !DF.wayUnder(w, p) && Math.hypot(p.x - q.x, p.z - q.z) > DF.COURSE_WAY.near; }
    return all(B(c), out);`),
  step("the press", `
    // an answer inside the guard, or off the screen, does nothing, and one after it starts no attack or jump as play begins
    const c = {}, out = {}; opened(); walkIn(); await shown(); const q = G.askClimb;
    DF.climbAnswer("on"); c.at_once = G.state === "climb" && G.askClimb === q;
    await sleep(200); DF.climbAnswer("on"); c.restarted = G.state === "climb";
    await sleep(300); DF.climbAnswer("new"); c.still_guarded = G.state === "climb" && DF.climbOpen() !== null;
    await sleep(400); for (const a of ["light", "heavy", "jump", "dodge", "guard"]) DF.taps[DF.BIND[a]] = true; DF.climbAnswer("on"); cur(); C = G.climb;
    c.began = G.state === "play" && C && C.at === 2 && atPadOf(2); step(); c.nothing = p.state === "free" && !p.air && C.live === false && Object.values(DF.taps).every((v) => !v) && Object.keys(DF.keys).every((k) => !DF.keys[k]);
    // an answer off the screen is nothing, a wrong word is nothing
    DF.climbAnswer("out"); c.off = p.state === "free" && G.state === "play"; DF.towerLeave(); cur(); walkIn(); await shown(); await sleep(400); DF.towerAnswer("sideways"); c.word = G.state === "climb" && !!G.askClimb;
    // the buttons, and the keys of the screen
    c.focus = document.activeElement === $("btnClimbOn") && $("btnClimbOn").hasAttribute("data-padfirst");
    const key = (code) => document.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
    key("ArrowDown"); c.down = document.activeElement === $("btnClimbNew"); key("ArrowDown"); c.down2 = document.activeElement === $("btnClimbOut"); key("ArrowDown"); c.end = document.activeElement === $("btnClimbOut"); key("ArrowUp"); key("ArrowUp"); c.up = document.activeElement === $("btnClimbOn");
    key("Space"); c.space = G.state === "climb"; const kup = new KeyboardEvent("keyup", { code: "Space", bubbles: true, cancelable: true }); document.dispatchEvent(kup); c.spaceUp = kup.defaultPrevented && G.state === "climb";
    key("ArrowRight"); c.right = document.activeElement === $("btnClimbNew"); key("ArrowRight"); key("ArrowLeft"); c.left = document.activeElement === $("btnClimbNew"); key("ArrowLeft"); c.leftEnd = document.activeElement === $("btnClimbOn"); key("Enter"); cur(); C = G.climb; c.enter = G.state === "play" && !!C && C.at === 2;
    DF.towerLeave(); cur(); walkIn(); await shown(); await sleep(400); key("Escape"); cur(); c.esc = G.state === "play" && G.climb === null && !G.askClimb && DF.climbOpen() !== null;
    walkIn(); await shown(); await sleep(400); $("btnClimbNew").click(); cur(); c.click = G.state === "play" && !!G.climb && G.climb.at === 0;
    return all(B(c), out);`),
  step("the Back gesture", `
    // on a phone, the Back gesture is Stay out, as it is at the gate's question; on a desktop there is none (skipped). The keys of the
    // steps before this one put a phone back in the desktop's mode, as a keyboard would, and a touch brings its buttons again
    if (!navigator.maxTouchPoints) return { pass: true, skipped: true };
    DF.TOUCH.setOn(true);
    const c = {}; opened(); walkIn(); await shown(); window.dispatchEvent(new PopStateEvent("popstate")); c.guard = G.state === "climb";
    await sleep(400); window.dispatchEvent(new PopStateEvent("popstate")); cur(); c.out = G.state === "play" && G.climb === null && p.state === "dodge" && !G.askClimb && DF.climbOpen() !== null;
    return all(B(c));`),
  step("the pad", `
    // a controller: A presses the focused button (Carry on first), B is Stay out, and a press that is let go after the screen opens answers nothing
    const c = {}; opened(); const pad = (b) => { const g = { id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", index: 0, connected: true, mapping: "standard", timestamp: performance.now(), buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: i === b, value: i === b ? 1 : 0 })), axes: [0, 0, 0, 0] };
      Object.defineProperty(navigator, "getGamepads", { configurable: true, writable: true, value: () => [g] }); };
    const poll = (n = 2) => { for (let i = 0; i < n; i++) DF.PAD.poll(1 / 60); }, press = (b) => { pad(b); poll(); pad(-1); poll(); }, was = Object.getOwnPropertyDescriptor(navigator, "getGamepads");
    try {
      pad(-1); DF.PAD.setActive(true); poll(); walkIn(); await shown(); poll(); c.focus = DF.PAD.focus === $("btnClimbOn");
      press(15); c.next = DF.PAD.focus === $("btnClimbNew"); press(14); c.back = DF.PAD.focus === $("btnClimbOn");
      press(0); c.guard = G.state === "climb"; await sleep(400); press(0); cur(); C = G.climb; c.a = G.state === "play" && !!C && C.at === 2;
      DF.towerLeave(); cur(); walkIn(); await shown(); poll(); press(1); c.guardB = G.state === "climb"; await sleep(400); press(1); cur(); c.b = G.state === "play" && G.climb === null && p.state === "dodge" && DF.climbOpen() !== null;
    } finally { pad(-1); poll(); DF.PAD.setActive(false); if (was) Object.defineProperty(navigator, "getGamepads", was); }
    return all(B(c));`),
  { ...step("the question fits", `
    // on this screen's size: the sentence, the three buttons in a row or wrapped, all inside the view and not over each other, each a target a thumb can find, and no scrolling
    const c = {}, out = {}; opened(); walkIn(); c.shown = await shown(); await sleep(450); await draw();
    const r = (e) => e.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, bs = ["btnClimbOn", "btnClimbNew", "btnClimbOut"].map($), h = $("climbQ"), s = scr();
    const inside = (e) => { const b = r(e); return b.left >= 0 && b.top >= 0 && b.right <= vw + 0.5 && b.bottom <= vh + 0.5; };
    const over = (a, b) => { const p_ = r(a), q = r(b); return p_.left < q.right - 1 && q.left < p_.right - 1 && p_.top < q.bottom - 1 && q.top < p_.bottom - 1; };
    c.inside = [h, ...bs].every(inside); c.apart = !over(bs[0], bs[1]) && !over(bs[1], bs[2]) && !over(bs[0], bs[2]) && ![...bs].some((b) => over(b, h));
    c.targets = bs.every((b) => r(b).height >= 43.5 && r(b).width >= 70); c.noScroll = s.scrollHeight <= s.clientHeight + 1 && s.scrollWidth <= s.clientWidth + 1;
    // the three lie as a row, centred, and none at the left, where the mouse comes back over Resume and Rise again
    c.centred = bs.every((b) => r(b).left > vw * 0.12) && Math.abs((r(bs[0]).left + r(bs[2]).right) / 2 - vw / 2) < vw * 0.06;
    c.words = $("climbQ").textContent.includes("section 3 of ") && bs.map((b) => b.textContent).join() === "Carry on,Start again,Stay out";
    out.size = [vw, vh]; out.boxes = [h, ...bs].map((e) => { const b = r(e); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; });
    return all(B(c), out);`, "t75-question"), wait: 300 },
  step("the question goes with its world", `
    // a world that comes up under the question takes it with it, and so does a pause
    const c = {}; opened(); walkIn(); await shown(); DF.enterCourse(null, "yard"); cur(); c.state = G.state === "play" && G.askClimb === null; await draw(); await draw(); c.screen = !scr().classList.contains("show");
    opened(); walkIn(); await shown(); DF.show("pause"); c.pause = G.askClimb === null && !scr().classList.contains("show"); DF.show("play");
    opened(); walkIn(); DF.enterHub(); c.hall = G.askClimb === null && G.state === "play" && G.climb === null; walkIn(); DF.enterCave("cave"); c.cave = G.askClimb === null && G.state === "play" && G.climb === null && G.askOff === false;
    return all(B(c));`),
  step("the top", `
    const c = {}, out = {}; const n = wide(2); fresh(); let T = tower(); const ids = T.secs.map((s) => s.id);
    // from the second landing to the top, however many there are between, each taken in one step
    const onUp = () => { for (let i = 2; i <= n; i++) { put(T.lands[i]); step(); } };
    // 3 s in the first section, 1 in the second
    leave(); step(); put(T.lands[0]); run(3); put(T.lands[1]); step(); run(1); onUp(); const r1 = rec(), k1 = JSON.stringify(store().climbs[0]);
    c.done = C.done === true && C.live === false && C.at === n; c.ended = store().open === null && store().climbs.length === 1 && store().climbs[0].done === true && store().climbs[0].sec === n && Math.abs(store().climbs[0].t - r1.t) < 0.001;
    let b = store().best[LAY]; c.best = !!b && b.climb.at === r1.began && b.climb.t === store().climbs[0].t && Object.keys(b.secs).join() === ids.join() && b.secs[ids[0]] === C.secs[0].t && b.secs[ids[1]] === C.secs[1].t;
    c.api = DF.climbBest(LAY).climb.at === r1.began && DF.climbOpen() === null && DF.climbsAll().length === 1;
    // nothing more is written for a climb at its top, standing or leaving
    run(6); const raw1 = raw(); DF.towerLeave(); cur(); c.leaves = raw() === raw1;
    // a slower climb: its first section quicker and its second slower: best.climb is as it was, each section's best is the quicker
    const s0 = b.secs[ids[0]], s1 = b.secs[ids[1]]; T = tower(); leave(); step(); put(T.lands[0]); run(1); put(T.lands[1]); step(); run(5); onUp(); const r2 = rec(); b = store().best[LAY];
    c.slower = r2.t > r1.t + 1 && JSON.stringify(b.climb) === JSON.stringify(JSON.parse(k1)) && b.secs[ids[0]] < s0 - 1 && b.secs[ids[0]] === C.secs[0].t && b.secs[ids[1]] === s1 && store().climbs.length === 2;
    out.t = [r1.t, r2.t]; out.secs = b.secs;
    // a quicker one takes best.climb
    T = tower(); leave(); step(); put(T.lands[0]); run(0.5); put(T.lands[1]); step(); run(0.5); onUp(); const r3 = rec(); b = store().best[LAY]; c.faster = r3.t < r1.t && b.climb.at === r3.began && b.climb.t === store().climbs[2].t && store().climbs.length === 3;
    // one left partway beside them still counts each section it finished
    T = tower(); leave(); step(); put(T.lands[0]); run(0.1); put(T.lands[1]); step(); run(0.1); const r4 = leaveKept(); b = store().best[LAY]; c.partway = b.secs[ids[0]] === store().open.secs[0].t && b.climb.at === r3.began && store().open.sec === 1 && b.secs[ids[0]] < r3.t;
    return all(B(c), out);`),
  step("fifty", `
    // 60 climbs ended, the best of them the oldest: the newest 50 and it are kept
    const c = {}; fresh(); const one = (i, o = {}) => ({ v: 1, at: 1e12 + i, lay: LAY, n: 1, cls: ["tanker"], t: 100 + i, done: false, sec: 0, secs: [{ id: "a", t: 100 + i, backs: 0 }], ...o });
    DF.climbEnd(one(0, { done: true, sec: 1, t: 50, secs: [{ id: "a", t: 50, backs: 0 }] })); for (let i = 1; i < 60; i++) DF.climbEnd(one(i));
    const a = DF.climbsAll(); c.count = a.length === 51; c.oldest = a[0].at === 1e12 && a[0].done === true; c.next = a[1].at === 1e12 + 10 && a.at(-1).at === 1e12 + 59; c.best = DF.climbBest(LAY).climb.at === 1e12;
    c.disk = store().climbs.length === 51 && store().climbs[0].at === 1e12 && store().best[LAY].climb.at === 1e12;
    // the open one is not counted among them, and a best time of a climb that has gone is not lost with it
    DF.climbKeep(one(100)); c.open = DF.climbsAll().length === 52 && store().climbs.length === 51 && store().open.at === 1e12 + 100; c.sec = DF.climbBest(LAY).secs.a === 50;
    fresh(); DF.climbEnd(one(0, { sec: 1, done: false, secs: [{ id: "a", t: 7, backs: 0 }, { id: "b", t: 0, backs: 0 }], n: 2 })); for (let i = 1; i < 60; i++) DF.climbEnd(one(i, { secs: [{ id: "a", t: 90 + i, backs: 0 }] }));
    c.gone = DF.climbsAll().length === 50 && DF.climbBest(LAY).secs.a === 7 && !DF.climbsAll().some((q) => q.at === 1e12);
    return all(B(c));`),
  step("another layout and a climb that cannot be carried on", `
    // an open climb of another layout, or of other sections, is ended as it stands and nothing is asked
    const c = {}, out = {}; wide(3);
    const cases = { "another layout": mk({ lay: 0 }), "other sections": mk({ n: 5, sec: 4, secs: [0, 1, 2, 3, 4].map((i) => ({ id: "x" + i, t: 1, backs: 0 })) }), "same count, other ids": mk({ secs: DF.TOWER_SECTIONS.map((s, i) => ({ id: "z" + i, t: 1, backs: 0 })) }) };
    for (const [k, o] of Object.entries(cases)) { DF.climbsDrop(); localStorage.setItem(KEY, JSON.stringify({ v: 1, open: o, climbs: [], best: {} })); walkIn(); cur(); C = G.climb;
      c[k + " no question"] = G.state === "play" && !G.askClimb && !!C && C.at === 0 && C.t === 0 && !!w.tower; const a = DF.climbsAll(); out[k] = a.length;
      c[k + " closed"] = a.length === 1 && a[0].at === o.at && a[0].done === false && store().open === null && store().climbs.length === 1 && store().climbs[0].at === o.at; c[k + " none open"] = DF.climbOpen() === null; }
    // this layout's own is asked about, and the lay is the one of the world
    DF.climbsDrop(); localStorage.setItem(KEY, JSON.stringify({ v: 1, open: mk(), climbs: [], best: {} })); walkIn(); c.asks = G.state === "climb";
    return all(B(c), out);`),
  step("a damaged store", `
    // one that cannot be carried on is not offered, whatever is wrong with it, and nothing throws: the doorway goes straight in
    const c = {}, out = {}; wide(3); const good = mk(), bad = {
      "secs a string": { secs: "x" }, "secs holes": { secs: [{}, {}, {}] }, "sec negative": { sec: -1 }, "sec fraction": { sec: 1.5 }, "sec null": { sec: null }, "sec past": { sec: 9 },
      "cls a string": { cls: "tanker" }, "cls empty": { cls: [] }, "cls numbers": { cls: [5] }, "t a string": { t: "5" }, "t negative": { t: -1 }, "t null": { t: null }, "n wrong": { n: 99 },
      "sec time": { secs: DF.TOWER_SECTIONS.map((s) => ({ id: s.id, t: "x", backs: 0 })) }, "backs": { secs: DF.TOWER_SECTIONS.map((s) => ({ id: s.id, t: 1, backs: -2 })) }, "at a string": { at: "x" }, "v 2": { v: 2 }, "done not a boolean": { done: 1 },
      "id proto": { secs: DF.TOWER_SECTIONS.map(() => ({ id: "__proto__", t: 1, backs: 0 })) } };
    for (const [k, o] of Object.entries(bad)) { DF.climbsDrop(); localStorage.setItem(KEY, JSON.stringify({ v: 1, open: { ...good, ...o }, climbs: [], best: {} })); let threw = null;
      try { walkIn(); cur(); C = G.climb; } catch (e) { threw = e.message; }
      c[k] = threw === null && G.state === "play" && !G.askClimb && !!C && C.at === 0 && DF.climbOpen() === null; if (threw) out[k] = threw; }
    for (const [k, text] of Object.entries({ "open a number": '{"v":1,"open":5,"climbs":[],"best":{}}', "climbs not a list": '{"v":1,"open":null,"climbs":7,"best":[]}', "an array": "[]", "null": "null", "a number": "5", "best bad": '{"v":1,"best":{"1":{"climb":3,"secs":{"__proto__":4,"a":"x"}},"x":5},"open":null,"climbs":[]}' })) {
      DF.climbsDrop(); localStorage.setItem(KEY, text); let threw = null; try { walkIn(); cur(); C = G.climb; DF.climbsAll(); DF.climbBest(LAY); } catch (e) { threw = e.message; } c["store " + k] = threw === null && !!C && DF.climbOpen() === null; if (threw) out[k] = threw; }
    // damaged ones among good ones are left out, the good ones kept
    DF.climbsDrop(); localStorage.setItem(KEY, JSON.stringify({ v: 1, open: good, climbs: [{ ...good, at: 5, sec: -1 }, { ...mk({ i: 7 }) }, null, 3], best: {} })); c.among = DF.climbsAll().length === 2 && DF.climbOpen().at === good.at;
    return all(B(c), out);`),
  step("another class", `
    // a climb names the classes it was played with while its timer ran, in order: the one it left the foot with first, and not one only looked at on the class screen
    const c = {}; wide(3); fresh(); let T = tower(); c.start = C.cls.join() === "tanker";
    DF.setClass("ranger"); c.foot = C.cls.join() === "tanker" && G.climb === C && p.clsId === "ranger";
    leave(); step(); c.left = C.cls.join() === "ranger" && C.live;
    DF.setClass("tanker"); step(); DF.setClass("ranger"); step(); DF.setClass("tanker"); step(); c.once = C.cls.join() === "ranger,tanker";
    put(T.lands[1]); step(); c.kept = store().open.cls.join() === "ranger,tanker" && G.climb === C && C.at === 1; DF.towerLeave(); cur();
    // looked at in the pause screen while it runs, and put back, is not played with
    fresh(); T = tower(); leave(); step(); run(0.5); DF.show("pause"); document.querySelector('.card[data-cls="ranger"]').click(); document.querySelector('.card[data-cls="tanker"]').click(); DF.show("play"); step(); c.looked = C.cls.join() === "tanker";
    // carried on with a class that is new to it, chosen before: it is added once the timer runs again, and the climb is played with it
    opened(); DF.setClass("ranger"); walkIn(); await shown(); await answer("on"); c.carried = !!C && C.cls.join() === "tanker" && p.clsId === "ranger" && C.at === 2;
    leave(); step(); c.carriedLive = C.cls.join() === "tanker,ranger"; DF.towerLeave(); cur(); c.stored = store().open.cls.join() === "tanker,ranger";
    // with one that is already there it is not added again
    walkIn(); await shown(); await answer("on"); leave(); step(); c.again = C.cls.join() === "tanker,ranger"; DF.setClass("tanker"); step(); c.back = C.cls.join() === "tanker,ranger" && p.clsId === "tanker";
    // a test world has no climb to add to
    DF.towerLeave(); cur(); DF.setClass("ranger"); DF.setClass("tanker"); c.world = G.climb === null;
    return all(B(c));`),
  step("storage that fails", `
    // a whole climb is played with the store refused, not JSON or written by a later build: it goes on, and its record is kept for the visit, but a later build's is not written over
    const c = {}, out = {}; wide(2); const SET = Storage.prototype.setItem, GET = Storage.prototype.getItem;
    const refuse = () => { Storage.prototype.setItem = function (k, v) { if (k === KEY) throw new DOMException("full", "QuotaExceededError"); return SET.call(this, k, v); }; };
    const allow = () => { Storage.prototype.setItem = SET; Storage.prototype.getItem = GET; };
    try {
      fresh(); refuse(); let r = play(); c.refused = C.done === true && DF.climbsAll().length === 1 && DF.climbsAll()[0].done === true && DF.climbsAll()[0].at === r.began && raw() === null && DF.climbBest(LAY).climb.at === r.began;
      // refused part of the way: the open climb is held, and a write that can be made afterwards carries it
      allow(); fresh(); refuse(); const T = tower(); leave(); step(); put(T.lands[0]); run(1); put(T.lands[1]); step(); DF.towerLeave(); cur(); c.held = DF.climbOpen() && DF.climbOpen().sec === 1 && raw() === null; allow();
      DF.climbEnd({ ...DF.climbOpen() }); c.later = !!raw() && store().open === null && store().climbs.length === 1;
      // read refused too
      allow(); fresh(); Storage.prototype.getItem = function (k) { if (k === KEY) throw new DOMException("denied", "SecurityError"); return GET.call(this, k); }; r = play(); c.unreadable = C.done === true && DF.climbsAll().length === 1 && DF.climbsAll()[0].at === r.began; allow();
      // not JSON: written over
      fresh(); localStorage.setItem(KEY, "{nope"); r = play(); c.notJson = C.done === true && DF.climbsAll().length === 1 && store().climbs.length === 1 && store().climbs[0].at === r.began;
      // a later build's: read as empty, never written
      const later = JSON.stringify({ v: 2, open: null, climbs: [{ at: 1 }], later: "its own" }); fresh(); localStorage.setItem(KEY, later); r = play();
      c.later_build = C.done === true && DF.climbsAll().length === 1 && DF.climbsAll()[0].at === r.began && raw() === later && DF.climbOpen() === null;
      // the same through a doorway: nothing asked, nothing written, and it plays
      walkIn(); c.walks = G.state === "play" && !!G.climb && raw() === later; DF.towerLeave(); cur(); c.leaves = raw() === later;
      for (const text of ["[]", "5", '"x"', '{"v":"1"}', '{"v":1,"climbs":null}']) { fresh(); localStorage.setItem(KEY, text); r = play(); c["text " + text] = C.done === true && DF.climbsAll().length === 1 && store().v === 1; }
    } finally { allow(); }
    return all(B(c), out);`),
  step("not kept", `
    // a practice, a climb begun from a landing, and god mode write nothing, whatever is reached
    const c = {}, out = {}; wide(2); fresh(); const run_ = (opts, top) => { const T = tower(opts); leave(); step(); put(T.lands[C.at]); run(6); for (let i = C.at + 1; top && i <= N(); i++) { put(T.lands[i]); step(); run(1); } window.dispatchEvent(new Event("pagehide")); DF.towerLeave(); cur(); };
    run_({ practice: true }, true); c.practice = raw() === null && DF.climbsAll().length === 0 && DF.climbBest(LAY) === null;
    run_({ at: 1 }, true); c.from = raw() === null && DF.climbsAll().length === 0;
    if (DF.DEV) { try { DF.DEV.god = true; run_({}, true); c.god = raw() === null && DF.climbsAll().length === 0 && DF.climbBest(LAY) === null; } finally { DF.DEV.god = false; } }
    // and a climb that is kept is not made not kept by what was
    run_({}, false); c.kept = !!raw() && !!DF.climbOpen();
    // god mode on for a while and then off taints the climb for good, though the dev menu forgets it by its run at a send-back
    if (DF.DEV) {
      try {
        wide(3); fresh(); const T = tower(); DF.DEV.god = true; leave(); step(); put(T.lands[1]); step(); run(1); DF.DEV.god = false; run(1.6);
        DF.respawn(); cur(); C = G.climb; c.noSaveOff = !DF.DEV.noSave(); leave(); step(); for (let i = 2; i <= N(); i++) { put(T.lands[i]); step(); if (i < N()) run(1); } c.tainted = C.practice === true && C.done === true;
        window.dispatchEvent(new Event("pagehide")); c.godOff = raw() === null && DF.climbsAll().length === 0 && DF.climbBest(LAY) === null; DF.towerLeave(); cur();
        // one kept before god mode touches it is ended as it stands, not left to be carried on
        fresh(); const U = tower(); leave(); step(); put(U.lands[1]); step(); run(1); const before = store().open; c.clean = !!before && before.t > 0;
        DF.DEV.god = true; step(); DF.DEV.god = false; run(1); put(U.lands[2]); step(); run(1);
        const s = store(); c.ended = s.open === null && s.climbs.length === 1 && s.climbs[0].at === before.at && s.climbs[0].done === false && s.climbs[0].t === before.t && s.climbs[0].sec === before.sec;
        DF.towerLeave(); cur(); c.after = DF.climbOpen() === null && store().open === null;
      } finally { DF.DEV.god = false; }
    }
    return all(B(c), out);`),
  step("two pages", `
    // the key is read again before each write: what another page wrote is merged in by a climb's at, and the newer open climb stays open
    const c = {}; wide(3); fresh(); const A = mk({ i: 100 }), Bc = mk({ i: 200 }), E = mk({ i: 150, done: false, sec: 0, t: 1 }), other = (o) => localStorage.setItem(KEY, JSON.stringify({ v: 1, ...o }));
    // this page holds A open; another writes B open and E ended
    DF.climbKeep(A); other({ open: Bc, climbs: [E], best: {} }); DF.climbKeep({ ...A, t: 6 });
    let s = store(); c.newer = s.open.at === Bc.at && s.climbs.map((q) => q.at).join() === [A.at, E.at].join() && s.climbs[0].t === 6;
    // the same climb open on both, the key's further on (another tab carried it on): this page, which has been waiting, does not write its copy back, and reads the key's
    fresh(); const far = { ...A, t: 500, sec: 2, secs: A.secs.map((q, k) => ({ ...q, t: k < 2 ? 250 : 0 })) }; DF.climbKeep(A); other({ open: far, climbs: [], best: {} }); DF.climbKeep({ ...A, t: 6 }); s = store(); c.behind = s.open.t === 500 && s.open.sec === 2 && DF.climbOpen().t === 500;
    fresh(); DF.climbKeep(A); other({ open: far, climbs: [], best: {} }); c.behindRead = DF.climbOpen().t === 500 && DF.climbOpen().sec === 2;
    // this page's is the newer: the other's older open climb is ended
    fresh(); DF.climbKeep(Bc); other({ open: A, climbs: [], best: {} }); DF.climbKeep({ ...Bc, t: 7 }); s = store(); c.mine = s.open.at === Bc.at && s.open.t === 7 && s.climbs.map((q) => q.at).join() === String(A.at);
    // one the other page ended stays ended
    fresh(); DF.climbKeep(A); other({ open: null, climbs: [{ ...A, t: 9 }], best: {} }); DF.climbKeep({ ...A, t: 10 }); s = store(); c.ended = s.open === null && s.climbs.length === 1 && s.climbs[0].t === 9;
    // a record this page ended while the key was refused is added by the next write, and reads see another page's
    fresh(); DF.climbEnd(E); localStorage.removeItem(KEY); DF.climbKeep(Bc); s = store(); c.refusedBefore = s.climbs.length === 1 && s.climbs[0].at === E.at && s.open.at === Bc.at;
    other({ open: null, climbs: [E, { ...A }], best: {} }); c.reads = DF.climbsAll().map((q) => q.at).join() === [A.at, E.at, Bc.at].join();
    // the best of both
    fresh(); const q1 = mk({ i: 1, done: true, sec: N(), t: 60 }), q2 = mk({ i: 2, done: true, sec: N(), t: 50 }); DF.climbEnd(q1); other({ open: null, climbs: [q2], best: { [LAY]: { climb: q2, secs: {} } } }); DF.climbEnd(mk({ i: 3, t: 70 })); c.bestOf = DF.climbBest(LAY).climb.at === q2.at && store().best[LAY].climb.at === q2.at;
    return all(B(c));`),
  step("the doorways", `
    const c = {}, out = {}; wide(2); fresh();
    // the test world's, beside the Yard's: on the middle, facing the spawn, signed, clear of every pad and the spawn
    const t = DF.genCourse(), q = t.ways[1], far = (o) => Math.hypot(o.x - q.x, o.z - q.z);
    c.two = t.ways.length === 2 && t.ways[0].to === "yard" && q.to === "tower" && q.text === "To the Lava Tower" && q.x === 0 && q.y === 0 && q.z === 8;
    c.faces = Math.sin(q.yaw) * (t.spawn.x - q.x) + Math.cos(q.yaw) * (t.spawn.z - q.z) > 5 && t.labels.at(-1).text === q.text && t.labels.at(-1).x === q.x && t.labels.at(-1).z === q.z;
    c.reach = far(t.spawn) >= 3 && far(t.ways[0]) >= 3 && t.courses.every((k) => far(k.pad) > 2) && DF.supportAt(t, q.x, q.z, q.y).b === t.blocks[0];
    // the tower's, on the foot and the top, to the left of the way and in the landing, clear of the pad and the line the way is walked on
    for (const n of [1, 3]) { const W = DF.genTower(Array.from({ length: n }, (_, i) => ({ ...DF.TOWER_SECTIONS[0], id: "s" + i }))), L = W.tower.lands, k = "tower " + n;
      c[k + " two"] = W.ways.length === 2 && W.ways.every((o) => o.to === "course" && o.text === "To the test world");
      [[W.ways[0], L[0], 0], [W.ways[1], L[n], n - 1]].forEach(([o, land, i], j) => { const f = [Math.sin(L[i].pad.yaw), Math.cos(L[i].pad.yaw)], dx = o.x - land.pad.x, dz = o.z - land.pad.z, side = dx * f[1] - dz * f[0];
        c[k + " on " + j] = o.y === land.y && DF.blockFar(land, o.x, o.z) === 0 && Math.hypot(dx, dz) > DF.COURSE_WAY.near + 0.9;
        c[k + " left " + j] = Math.abs(side - DF.TOWER.door) < 1e-6 && Math.abs(dx * f[0] + dz * f[1]) < 1e-6;
        // it looks into the landing
        c[k + " looks " + j] = Math.sin(o.yaw) * (land.pad.x - o.x) + Math.cos(o.yaw) * (land.pad.z - o.z) > 1.5; });
      c[k + " signs"] = W.ways.every((o) => W.labels.some((l) => l.text === o.text && l.x === o.x && l.z === o.z && l.y === o.y + DF.COURSE_WAY.sign)); }
    return all(B(c), out);`),
  step("out by a doorway", `
    // the doorways on the foot and the top lead to the test world, to the front of the tower's doorway, clear of its reach, looking away from it, and it does not take them again until the move is let go
    const c = {}, out = {}; wide(2); fresh();
    for (const [name, top] of [["foot", false], ["top", true]]) { let T = tower(); const n = N(); if (top) { leave(); step(); put(T.lands[0]); run(0.3); for (let i = 1; i <= n; i++) { put(T.lands[i]); step(); } }
      const q = w.ways[top ? 1 : 0], tw = w; c[name + " at"] = (top ? C.done : C.t === 0) && q.y === T.lands[top ? n : 0].y; at(q.x, q.y, q.z); p.state = "free"; const was = G.world; step(); cur();
      const d = way("tower"); out[name] = [p.x - d.x, p.z - d.z, p.yaw]; const dist = Math.hypot(p.x - d.x, p.z - d.z);
      c[name + " out"] = G.world !== was && !w.tower && G.zone === "course" && G.climb === null && !!G.course && G.course.at === null && G.state === "play";
      c[name + " front"] = dist > DF.COURSE_WAY.near + 1 && dist < 6 && p.y === 0 && !p.air && !DF.wayUnder(w, p) && near(p.yaw, d.yaw, 1e-9) && cam.yaw === p.yaw && (p.x - d.x) * Math.sin(d.yaw) + (p.z - d.z) * Math.cos(d.yaw) > 1;
      c[name + " came"] = G.course.came === true; const there = w; down("back"); run(1); c[name + " held"] = G.world === there && G.climb === null && !G.askClimb && G.state === "play"; at(0, 0, 0); still(); step(); cur();
      // and the way in again is the same doorway, once the move is let go
      c[name + " free"] = G.course.came === false; }
    // a kept climb stays kept through it, a climb at the top does not, and the foot's with nothing done writes nothing
    fresh(); tower(); DF.towerUpdate(1 / 60); { const q = w.ways[0]; at(q.x, 0, q.z); p.state = "free"; step(); cur(); } c.nothing = raw() === null;
    return all(B(c), out);`),
  step("walking in", `
    // who comes in with the move held stands on the landing until it has been let go once: by the keys, the touch stick and a controller's, on a fresh climb, one carried on and one begun again. The question's screen lets go of
    // the keys and the finger, but a key still down repeats as play goes on, and a controller's stick is read again
    const c = {}, out = {}; wide(3); const code = DF.BIND.fwd, key = (type, repeat = false) => document.dispatchEvent(new KeyboardEvent(type, { code, repeat, bubbles: true }));
    const T_ = DF.TOUCH.move, BY = { keys: [() => key("keydown"), () => key("keyup"), () => key("keydown", true)], stick: [() => Object.assign(T_, { x: 0, y: 1, mag: 1 }), () => Object.assign(T_, { x: 0, y: 0, mag: 0 })], pad: [() => (DF.PAD.move = { x: 0, y: 1, mag: 1 }), () => (DF.PAD.move = { x: 0, y: 0, mag: 0 })] };
    try { for (const [by, [press, free, again = () => {}]] of Object.entries(BY)) for (const how of by === "stick" ? ["fresh"] : ["fresh", "on", "new"]) { const k = by + " " + how; if (how === "fresh") fresh(); else opened();
      still(); DF.enterCourse(); DF.show("play"); cur(); const q = way("tower"); at(q.x + 3 * Math.sin(q.yaw), 0, q.z + 3 * Math.cos(q.yaw), q.yaw + Math.PI); cam.yaw = q.yaw + Math.PI; p.state = "free"; press(); let n = 0; while (!G.climb && G.state === "play" && n++ < 240) { step(); cur(); }
      c[k + " walks in"] = n > 10 && n < 240 && (how === "fresh" ? !!G.climb : G.state === "climb");
      if (how !== "fresh") { await shown(); again(); await answer(how); } cur(); C = G.climb; const i = how === "on" ? 2 : 0, me = p; again();
      run(2, () => again()); out[k] = [p.x - w.tower.lands[i].pad.x, p.z - w.tower.lands[i].pad.z]; c[k + " stands"] = G.player === me && atPadOf(i) && waits(i) && !C.live && C.secs.every((s) => s.backs === (how === "on" && s === C.secs[1] ? 1 : 0));
      // it is let go, and the next one is a move
      free(); step(); c[k + " still"] = atPadOf(i); press(); run(0.3); c[k + " walks"] = Math.hypot(p.x - w.tower.lands[i].pad.x, p.z - w.tower.lands[i].pad.z) > 0.5 && G.player === me;
      // held on off the landing and into a send-back, it goes on from the landing at once
      until(() => C.lava.on, 240); run(0.1); run(1.6); if (G.player === me) { C.lava.y = p.y + 1; step(); } cur(); const q2 = w.tower.lands[C.at].pad; run(0.3); c[k + " after a send-back"] = p !== me && Math.hypot(p.x - q2.x, p.z - q2.z) > 0.5; free(); }
      // one sent back with the first hold never let go walks too
      fresh(); down("fwd"); DF.enterTower(); DF.show("play"); cur(); C = G.climb; run(0.2); { const me = p; c["held at first"] = atPadOf(0); C.lava.y = p.y + 1; step(); cur(); run(0.3); c["sent back, never let go"] = p !== me && Math.hypot(p.x - w.tower.lands[0].pad.x, p.z - w.tower.lands[0].pad.z) > 0.5; } still();
      // with none held the first press counts, at the first step
      fresh(); tower(); down("fwd"); run(0.3); c["none held"] = Math.hypot(p.x - w.tower.lands[0].pad.x, p.z - w.tower.lands[0].pad.z) > 0.5;
      // let go as it is gone in again: nothing is kept from the climb before. And no other world does it
      still(); tower(); down("fwd"); DF.enterTower(); cur(); DF.enterTower(); still(); step(); down("fwd"); cur(); run(0.3); c["let go"] = Math.hypot(p.x - w.tower.lands[0].pad.x, p.z - w.tower.lands[0].pad.z) > 0.5;
      for (const world of ["course", "yard"]) { down("fwd"); DF.enterCourse(null, world); cur(); const x = p.x, z = p.z; run(0.3); c["not in " + world] = Math.hypot(p.x - x, p.z - z) > 0.5; }
    } finally { for (const [, free] of Object.values(BY)) free(); still(); }
    fresh(); return all(B(c), out);`),
  step("the pause and the death screens", `
    const c = {}; wide(2); fresh(); tower(); const b = $("btnBase"), d = $("btnDeadBase");
    DF.show("pause"); c.pause = b.textContent === "Leave the tower" && b.style.display !== "none"; DF.show("dead"); c.dead = d.textContent === "Leave the tower";
    DF.show("play"); cur(); DF.enterCourse(); DF.show("pause"); cur(); c.world = b.textContent === "Return to base"; DF.show("dead"); c.worldDead = d.textContent === "Return to base"; DF.show("play");
    // the button leaves, keeps the climb and asks nothing
    tower(); leave(); step(); run(1); const t = C.t; DF.show("pause"); b.click(); cur(); c.left = G.state === "play" && G.climb === null && !w.tower && G.course.came === true && store().open.t === t && near(p.x, way("tower").x, 1e-9);
    c.front = Math.abs(p.z - (way("tower").z + 3.5 * Math.cos(way("tower").yaw))) < 1e-9 && !DF.wayUnder(w, p);
    // and the hall's own keeps its words
    DF.enterHub(); DF.show("pause"); c.hall = b.style.display === "none"; DF.show("play"); DF.enterCave("cave"); DF.show("pause"); c.cave = b.textContent === "Return to base"; DF.show("play");
    return all(B(c));`),
  step("tidy", `
    DF.TOWER_SECTIONS.length = N0; fresh(); DF.enterCave("cave"); DF.show("play"); return { pass: DF.TOWER_SECTIONS.length === N0 };`),
];
