// The link log (docs/notes/coop.md "The link log"): the gaps and percentiles,
// a hidden tab's long gap, the round trip from the echo, holds, the ten-second
// windows and the cap on them, a frame's slow count and waiting time, jumps, the buffer,
// the event cap, and the saved copy, calling DF.linkLog directly; then the
// co-op client feeding it in a run over the fake link, and the buttons that
// copy it out (docs/notes/coop.md).
// Run with: node build.mjs && SCRIPT=$PWD/tests/t44.mjs node test.mjs smoke
// Every step returns an object with a boolean `pass`.
export default [
  { name: "gaps and percentiles", eval: () => { const L = DF.linkLog; L.reset("fake");
      for (let i = 0; i <= 100; i++) L.snap(i * 50, 0, 255);
      const o = L.export().open; return { pass: o.snaps === 101 && o.gap[0] === 50 && o.gap[3] === 50 && o.rtt === null, o }; } },
  { name: "a hidden tab shows as one long gap", eval: () => { const L = DF.linkLog; L.reset("fake");
      L.snap(0, 0, 255); L.snap(50, 0, 255); L.snap(5050, 0, 255);
      return { pass: L.export().open.gap[3] === 5000 }; } },
  { name: "round trip from the echo, wrapped and stale", eval: () => { const L = DF.linkLog; L.reset("fake");
      L.snap(65500, 65370, 30);  // 130 less the 30 held: 100
      L.snap(65616, 65530, 6);   // the clock's low 16 bits wrapped past the stamp: 86 less 6: 80
      L.snap(66000, 500, 255);   // stale: no sample
      const r = L.export().open.rtt; return { pass: r && r[0] === 80 && r[1] === 100, r }; } },
  { name: "holds are runs of holding frames", eval: () => { const L = DF.linkLog; L.reset("fake");
      const f = (ms, h) => L.frame(ms, 16, h, false);
      f(0, false); f(16, true); f(32, true); f(48, false); f(64, true); f(80, false);
      const o = L.export().open; return { pass: o.holds === 2 && o.holdMs === 48 && o.holdMax === 32, o }; } },
  { name: "windows close at 10 s and the log keeps 360", eval: () => { const L = DF.linkLog; L.reset("fake");
      for (let w = 0; w < 400; w++) L.snap(w * 10000, 0, 255);
      const x = L.export(); return { pass: x.windows.length === 360 && x.windows[359].t === 3980 && x.v === 1 && typeof x.build === "string" }; } },
  { name: "a window closes 10 s after its start and not before; t counts from the first call", eval: () => { const L = DF.linkLog; L.reset("fake");
      L.snap(5000, 0, 255); L.snap(14999, 0, 255); const a = L.export().windows.length;
      L.snap(15000, 0, 255); const x = L.export();
      return { pass: a === 0 && x.windows.length === 1 && x.windows[0].t === 0 && x.windows[0].snaps === 2 && x.open.t === 10 && x.open.snaps === 1, x }; } },
  { name: "frames: percentiles, slow, waiting, jumps and the buffer", eval: () => { const L = DF.linkLog; L.reset("worker");
      for (let i = 0; i < 100; i++) L.frame(i * 16, i < 90 ? 16 : 30, false, i < 10);
      L.jump(2000); L.jump(2100); L.buf(3); L.buf(7); L.buf(5);
      const x = L.export(), o = x.open;
      return { pass: x.kind === "worker" && o.frame[0] === 16 && o.frame[1] === 30 && o.slow === 10 && o.waitMs === 160 && o.jumps === 2 && o.buf === 7, o }; } },
  { name: "a hold that crosses a window counts where it began", eval: () => { const L = DF.linkLog; L.reset("fake");
      L.frame(0, 16, false, false); L.frame(9990, 16, true, false); L.frame(10000, 16, true, false); L.frame(10016, 16, false, false);
      const x = L.export(), w = x.windows[0], o = x.open;
      return { pass: w.holds === 1 && w.holdMs === 16 && w.holdMax === 32 && o.holds === 0 && o.holdMs === 16, w, o }; } },
  { name: "events keep the last 200, timed from the log's zero", eval: () => { const L = DF.linkLog; L.reset("fake");
      for (let i = 0; i < 250; i++) L.event(1000 + i * 10, "e" + i, "why" + i);
      const e = L.export().events;
      return { pass: e.length === 200 && e[0].kind === "e50" && e[199].why === "why249" && e[0].t === 0.5 && e[199].t === 2.49, first: e[0], last: e[199] }; } },
  { name: "save and last round trip, and last is null on any error", eval: () => { const L = DF.linkLog; L.reset("fake");
      try { localStorage.removeItem("dr.linklog"); } catch (e) {}
      const none = L.last();
      for (let w = 0; w < 3; w++) L.snap(w * 10000, 0, 255);  // two closes, each saves
      const got = L.last();
      localStorage.setItem("dr.linklog", "{not json");
      const bad = L.last();
      const real = localStorage.setItem;
      Storage.prototype.setItem = () => { throw new Error("full"); };
      let threw = false; try { L.save(); } catch (e) { threw = true; }
      Storage.prototype.setItem = real;
      localStorage.removeItem("dr.linklog");
      return { pass: none === null && got && got.v === 1 && got.windows.length === 2 && bad === null && !threw, none, got, bad, threw }; } },
  // The client feeds the log in a co-op run over the lag dial's fake link
  // (DF.coopSolo, as t27 drives it). Its ping is a round trip, half each way,
  // and its loss is in percent: a lost frame arrives ping + 60 ms late, and
  // every frame behind it waits. The runs pass here false: t27's helper
  // sends the host this player's state directly, unstamped, which would echo 0.
  // The fake link reads a round trip about two frames short: a frame is due
  // ping / 2 after the link's clock as of the last step, which runs a frame
  // behind both the page's send (before the drive) and the host's snapshot
  // (sent in host.tick, before pair.step), so 100 ms reads as 67.
  { name: "a clean fake link logs its round trip and no holds", eval: () => { const { G } = DF; G.manual = true;
      const co = (window.__co = { r: null, solo(o) { co.r = DF.coopSolo(o); return co.r; }, run: (sec) => co.r.step(sec) });
      co.solo({ ping: 100, jit: 0, loss: 0 }); co.run(25);
      const x = DF.linkLog.export(), w = x.windows[1];
      return { pass: x.kind === "fake" && x.windows.length >= 2 && w.rtt[0] >= 60 && w.rtt[0] <= 150 && w.gap[0] >= 40 && w.gap[0] <= 60 && w.holds === 0 && x.events[0].kind === "begin", kind: x.kind, n: x.windows.length, w, ev: x.events[0] }; } },
  { name: "a lossy link logs holds", eval: () => { const co = window.__co; DF.G.manual = true;
      co.solo({ ping: 200, jit: 20, loss: 5 }); co.run(25);
      const w = DF.linkLog.export().windows; return { pass: w[0].holds + w[1].holds > 0 && w[1].gap[3] > w[1].gap[0], w0: w[0], w1: w[1] }; } },
  { name: "ending a run saves the log, and a full store does not throw", eval: () => { const co = window.__co; DF.G.manual = true;
      co.solo({ ping: 50 }); co.run(2);
      const set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error("full"); };
      let threw = false; try { DF.coopEnd("left"); } catch (e) { threw = true; }
      Storage.prototype.setItem = set;
      const ev = DF.linkLog.export().events; return { pass: !threw && DF.net() === null && ev[ev.length - 1].kind === "end" && ev[ev.length - 1].why === "left", threw, ev }; } },
  { name: "hiding the page is logged", eval: () => { const co = window.__co; DF.G.manual = true; co.solo({ ping: 50 }); co.run(1);
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange"));
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange"));
      delete document.visibilityState;
      const k = DF.linkLog.export().events.map((e) => e.kind); DF.coopEnd("left");
      return { pass: k.includes("hidden") && k.indexOf("visible") > k.indexOf("hidden"), k }; } },
  // The buttons that copy it out (docs/notes/coop.md "The link log"): the
  // pause screen's in a co-op run, the room screen's for the last saved log.
  { name: "the pause screen offers the log in a co-op run only", eval: () => { const co = window.__co; DF.G.manual = true;
      if (DF.net()) DF.coopEnd("left"); DF.HUD.update();
      const before = document.getElementById("pauseLogRow").hidden;
      co.solo({ ping: 50 }); co.run(1); DF.HUD.update();
      return { pass: before === true && document.getElementById("pauseLogRow").hidden === false, before }; } },
  { name: "on the pause screen the button shows inside the screen", shot: "t44-pause-log", eval: () => { DF.show("pause");
      const b = document.getElementById("pauseLog"), r = b.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      const pad = DF.PAD ? DF.PAD.focusables().includes(b) : true;
      return { pass: r.width > 0 && r.left >= 0 && r.right <= vw && pad, r: [r.left, r.right, vw], pad }; } },
  { name: "copying puts the log's JSON on the clipboard", eval: async () => { let got = null;
      navigator.clipboard.writeText = async (t) => { got = t; };
      const b = document.getElementById("pauseLog"); b.click(); await new Promise((r) => setTimeout(r, 50));
      const x = JSON.parse(got); return { pass: x.v === 1 && Array.isArray(x.windows) && x.kind === "fake" && b.textContent === "Copied", text: b.textContent }; } },
  { name: "a refused clipboard says so and does not throw", eval: async () => {
      navigator.clipboard.writeText = async () => { throw new Error("denied"); };
      document.execCommand = () => false;
      const b = document.getElementById("pauseLog"); let threw = false; try { b.click(); } catch (e) { threw = true; }
      await new Promise((r) => setTimeout(r, 50)); const t = b.textContent;
      await new Promise((r) => setTimeout(r, 1600));
      return { pass: !threw && t === "Copy failed" && b.textContent === "Copy connection log", t, back: b.textContent }; } },
  { name: "the room screen offers the last saved log", shot: "t44-room-log", eval: () => { DF.coopEnd("left"); DF.show("title"); DF.openMenu("coop");
      const b = document.getElementById("roomLog"), r = b.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      return { pass: b.hidden === false && r.width > 0 && r.left >= 0 && r.right <= vw && DF.PAD.focusables().includes(b), r: [r.left, r.right, vw] }; } },
  { name: "the room screen offers none when there is no saved log", eval: () => { localStorage.removeItem("dr.linklog");
      DF.show("title"); DF.openMenu("coop"); const none = document.getElementById("roomLog").hidden === true;
      DF.show("title"); return { pass: none }; } },
];
