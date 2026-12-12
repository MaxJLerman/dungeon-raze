// Live tuning of the jump's numbers from the dev menu, and a run through the test
// world's courses with the camera watched (docs/notes/height.md, "Tuning" and
// "The test world", docs/notes/dev-menu.md).
// Run with: JUMP=1 SCRIPT=$PWD/frontend/tests/t61.mjs node frontend/test.mjs smoke
// Then look at frontend/shots/t61-tune.png: the steppers, the numbers and the line to send back.
import { jstep } from "./lib/jump.mjs";
import { K } from "./lib/course.mjs";

const step = (name, body, shot) => jstep(name, K + body, shot);
// the course steps: the driver of lib/course.mjs, with the camera stepped and its distance and the player's place on the
// screen read after every step of the game, and no key held but the stick, sprint and jump
const WATCH = `
  const ALLOWED = new Set(["fwd", "sprint", "jump"].map((a) => DF.BIND[a]));
  const go = (cls, ids, c = {}, out = {}) => {
    for (const id of ids) { let least = 99, off = 0, frames = 0, extra = 0;
      const r = drive(cls, id, () => { DF.camUpdate(1 / 60); frames++; least = Math.min(least, cam.cd); if (!onScreen()) off++;
        for (const o of [DF.keys, DF.taps]) for (const k in o) if (o[k] && !ALLOWED.has(k)) extra++; });
      const key = cls + " " + id;
      c[key] = r.ok && r.t <= 90 && least >= 1.5 && off === 0 && extra === 0;
      out[key] = r.ok ? { s: +r.t.toFixed(1), cd: +least.toFixed(2), off, extra } : r.why; }
    return all(c, out); };
`;
// how high a jump from level ground goes, by the player's feet, and the Jump button held just once
const TOP = `
  const top = () => { still(); world([]); DF.setClass("tanker"); p = G.player; at(0, 0, 0); step(); tap("jump"); let m = 0; run(2, () => { m = Math.max(m, p.y); }); return m; };
`;
export default [
  step("the slowest class gets round", WATCH + `return go("tanker", IDS);`),
  step("and the others", WATCH + `
    const c = {}, out = {};
    for (const cls of Object.keys(DF.CLASSES).filter((k) => k !== "tanker")) go(cls, ["sprint", "ledges", "movers"], c, out);
    return all(c, out);`),
  step("tuning", TOP + `
    const c = {}, out = {}, KEYS = ["h", "air", "steer", "late", "early", "reach", "climb"], STEP = { h: 0.05, air: 0.05, steer: 1, late: 0.02, early: 0.02, reach: 0.1, climb: 0.05 };
    const stored = () => localStorage.getItem("dungeon-raze.jumptune");
    DF.devTuneReset(); c.fresh = stored() === null && J.h === 1.3;
    // the next jump's top goes up by 0.05, within 0.02
    const t0 = top(); DF.devTune("h", 1); const t1 = top(); out.top = [+t0.toFixed(3), +t1.toFixed(3)];
    c.base = near(t0, 1.3, 0.02); c.raised = near(t1 - t0, 0.05, 0.02) && J.h === 1.35;
    // it survives a reload: the page's load is devTuneLoad, which starts from the core's numbers and lays the kept ones over them
    c.kept = JSON.parse(stored()).h === 1.35; J.h = 1.3; DF.devTuneLoad(); c.reloaded = J.h === 1.35 && near(top(), t1, 1e-9);
    // the reset brings back 1.3, and keeps nothing
    DF.devTuneReset(); c.reset = J.h === 1.3 && stored() === null && near(top(), t0, 1e-9);
    // each of the seven moves by its own step both ways, and the text lists all seven
    for (const k of KEYS) { const v = J[k], up_ = DF.devTune(k, 1), dn = DF.devTune(k, -1); c[k] = near(up_ - v, STEP[k], 1e-9) && dn === v && J[k] === v; }
    DF.devTune("steer", 1); DF.devTune("reach", -1);
    const text = DF.devTuneText(); out.text = text; c.text = KEYS.every((k) => text.includes(k + " " + J[k])) && text.includes("steer 11*") && text.includes("reach 1.5*") && text.includes("h 1.3,") && !text.includes("NaN");
    // a stepper keeps to its range and a key it does not know is nothing
    for (let i = 0; i < 200; i++) { DF.devTune("h", -1); DF.devTune("air", 1); DF.devTune("late", -1); }
    c.range = J.h === 0.1 && J.air === 3 && J.late === 0 && DF.devTune("nothing", 1) === null; DF.devTuneReset();
    // what the device holds that is not a number in range is ignored
    localStorage.setItem("dungeon-raze.jumptune", JSON.stringify({ h: "x", air: -3, steer: 12, late: 99, junk: 1 })); DF.devTuneLoad();
    c.bad = J.h === 1.3 && J.air === 0.7 && J.steer === 12 && J.late === 0.1 && !("junk" in J);
    localStorage.setItem("dungeon-raze.jumptune", "{not json"); DF.devTuneLoad(); c.broken = J.steer === 10;
    DF.devTuneReset();
    // the buttons on the dev screen do the same
    const b = (k, d) => document.querySelector('[data-dev-tune="' + k + '"][data-dir="' + d + '"]');
    c.buttons = KEYS.every((k) => b(k, -1) && b(k, 1)); b("climb", 1).click(); b("climb", 1).click(); c.click = near(J.climb, 0.55, 1e-9) && stored() !== null;
    c.shown = document.querySelector('[data-dev-tune-value="climb"]').textContent === "climb 0.55" && document.getElementById("devTuneText").textContent === DF.devTuneText();
    // the look of it
    DF.show("pause"); DF.openMenu("dev"); document.getElementById("devTuneText").scrollIntoView({ block: "end" });
    return all(c, out);`, "t61-tune"),
  step("the numbers are as they were", `
    // nothing of the tuning is left, and the game goes on
    DF.devTuneReset(); DF.show("play"); const k = DF.JUMP;
    return { pass: k.h === 1.3 && k.air === 0.7 && k.steer === 10 && k.late === 0.1 && k.early === 0.1 && k.reach === 1.6 && k.climb === 0.45 && localStorage.getItem("dungeon-raze.jumptune") === null };`),
];
