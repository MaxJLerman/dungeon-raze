// ---------- HUD ----------
const $ = (id) => document.getElementById(id);
// a whole number with thousands separators: 12,345,678
const numText = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// The most labels drawn in a frame, the nearest on show: the portals' ranks
// and the world's own labels (the library's door and the shelves' letters)
// together.
const HUD_LABELS = 16;
// How far over or under the player a world's label is still drawn, metres
const LABEL_UP = 8;
// An enemy's name over its head shows only while it is looked at or locked:
// it fades in over `in` seconds, stays `hold` seconds after the look leaves
// it and fades out over `out`. Its bars do not fade (enemies.md, "Name tags").
const TAG = { in: 0.18, hold: 0.8, out: 0.6 };
const HUD = (() => {
  let el = null,
    ebars = [],
    hpLag = 100,
    mapT = 0,
    lastMsg = "",
    // the HUD's own clock, and when each enemy's look began and last held
    tagT = 0;
  const seen = new WeakMap();
  // how much of an enemy's name shows, 0 to 1, given whether it is looked at
  // now. A look that starts after the name has gone starts the fade in again.
  function tagAlpha(e, look) {
    let r = seen.get(e);
    if (look) {
      if (!r || tagT - r.last > TAG.hold + TAG.out) seen.set(e, (r = { on: tagT, last: tagT }));
      else r.last = tagT;
    }
    if (!r) return 0;
    const a = Math.min(TAG.in > 0 ? (tagT - r.on) / TAG.in : 1, 1 - (tagT - r.last - TAG.hold) / Math.max(TAG.out, 1e-3));
    return Math.max(0, Math.min(1, a));
  }
  // the score as shown, counting up from `from` to `to` over SCORE_UP seconds
  // (t since it started); the last fxN seen, and the animation playing (fxC)
  // with the time it has left
  const SCORE_UP = 0.4,
    FX_T = { up: 0.55, down: 0.4, brk: 0.7 },
    sc = { shown: 0, from: 0, to: 0, t: 0, fxN: 0, fxC: "", fxT: 0 };
  function init() {
    el = {
      hp: $("hpF"),
      hpL: $("hpL"),
      st: $("stF"),
      fo: $("foF"),
      heals: $("heals"),
      knives: $("knives"),
      blink: $("blinkR"),
      veil: $("veilM"),
      boss: $("boss"),
      bn: $("bossNm"),
      bh: $("bhF"),
      bp: $("bpF"),
      ret: $("ret"),
      prompt: $("prompt"),
      msgs: $("msgs"),
      map: $("map"),
      vigR: $("vigR"),
      vigW: $("vigW"),
      stBar: $("stBar"),
      cross: $("cross"),
      hint: $("hint"),
      fade: $("fade"),
      plaque: $("plaque"),
      plTitle: $("plaqueTitle"),
      plBody: $("plaqueBody"),
      plMarks: $("plaqueMarks"),
      plClose: $("plaqueClose"),
      score: $("score"),
      scoreV: $("scoreV"),
      combo: $("combo"),
      comboX: $("comboX"),
      comboN: $("comboN"),
      comboNext: $("comboNext"),
      comboF: $("comboF"),
      foBar: $("foF").parentNode,
      climb: $("climb"),
      climbT: $("climbT"),
      climbLava: $("climbLava"),
      climbMore: $("climbMore"),
      climbSplit: $("climbSplit"),
      climbBest: $("climbBest"),
      climbSec: $("climbSec"),
    };
    const host = $("ebars");
    for (let i = 0; i < 10; i++) {
      const d = document.createElement("div");
      d.className = "eb";
      d.innerHTML = '<span class="tag"></span><i></i><b></b>';
      host.appendChild(d);
      ebars.push({
        d,
        nm: d.firstChild,
        hp: d.children[1],
        po: d.lastChild,
        name: "",
        tier: -1,
        a: -1,
      });
    }
  }
  function pips(n, max, ch) {
    let s = "";
    for (let i = 0; i < max; i++)
      s += '<u class="' + (i < n ? "on" : "") + '">' + ch + "</u>";
    return s;
  }
  // True when the player is looking at an enemy: it is near the middle of the
  // screen with nothing solid between them. s is the screen point above its
  // head. The zone is a tall box because the camera rests above the player
  // looking down, which puts an enemy straight ahead above the screen centre.
  // The box grows with the enemy's size on screen. This only reads.
  function looked(e, s) {
    const m = R.toScreen(e.x, (e.lv || 0) + e.y + e.def.top * 0.55, e.z);
    if (!m) return false;
    const W = canvas.clientWidth,
      H = canvas.clientHeight,
      hh = Math.abs(m[1] - s[1]);
    if (Math.abs(m[0] - W / 2) > 0.1 * H + 0.5 * hh) return false;
    if (Math.abs(m[1] - H / 2) > 0.28 * H + hh) return false;
    // past walls and blocks (inSight; the flat line with no blocks)
    return inSight(e);
  }
  function update(dt) {
    const p = G.player;
    if (!p) return;
    coopHud();
    hpLag = p.hp > hpLag ? p.hp : damp(hpLag, p.hp, 3, dt);
    el.hp.style.width = sat(p.hp / p.maxHp) * 100 + "%";
    el.hpL.style.width = sat(hpLag / p.maxHp) * 100 + "%";
    // guard posture: hidden while empty, warning near a guard break
    el.st.style.width = sat(p.posture / p.maxPosture) * 100 + "%";
    el.stBar.classList.toggle("idle", p.posture <= 0);
    el.stBar.classList.toggle("warn", p.posture >= p.maxPosture * POSTURE.warn);
    el.fo.style.width = sat(p.focus / 100) * 100 + "%";
    // the tool and the ability are dimmed where they are off (the Lava Tower)
    const off = noKit();
    if (el.off !== off) {
      el.off = off;
      el.foBar.classList.toggle("empty", off);
      el.knives.classList.toggle("empty", off);
    }
    // the Healer's guardian cannot be called again while one is out
    el.fo.classList.toggle("ready", p.focus >= p.cls.special.cost && !G.ward && !off);
    if (el.hintCls !== p.clsId + off) {
      el.hintCls = p.clsId + off;
      hint();
    }
    const cl = p.cls,
      it = p.heals + "|" + p.tool + p.clsId;
    if (it !== el.items) {
      el.items = it;
      el.heals.innerHTML = pips(p.heals, 3, "◆");
      el.knives.innerHTML = pips(p.tool, cl.tool.max, cl.tool.ch);
    }
    // the buff line: Berserk or Fortress, a Mend and the Healer's guardian
    // running beside it (the guardian's time in place of READY), and a root
    const bl = [];
    if (p.root > 0) bl.push("ROOTED");
    if (p.buff) bl.push(p.buff.toUpperCase() + " " + Math.ceil(p.buffT) + "s");
    if (p.mend) bl.push("MEND " + Math.ceil(p.mend.left) + "s");
    if (G.ward) bl.push(cl.special.name.toUpperCase() + " " + Math.ceil(G.ward.t) + "s");
    const bt = bl.length
      ? bl.join(" · ")
      : p.focus >= cl.special.cost && !off
        ? cl.special.name.toUpperCase() + " READY"
        : "";
    if (bt !== el.bt) {
      el.bt = bt;
      el.blink.textContent = bt;
    }
    // the Healer's Stillness: HIDDEN beside the focus bar while it holds, but
    // not in the boss's cave, where the boss is never fooled
    const veilShown = !!p.veil && !G.inBoss;
    if (veilShown !== el.veilOn) {
      el.veilOn = veilShown;
      el.veil.classList.toggle("on", el.veilOn);
    }
    el.cross.style.display =
      cl.ranged && !p.lock && G.state === "play" ? "block" : "none";
    scoreHud(dt);
    climbHud();
    // boss bar
    let boss = null;
    for (const e of G.enemies) if (e.def.boss && !e.dead && e.aware) boss = e;
    el.boss.classList.toggle("show", !!boss);
    if (boss) {
      if (el.bossE !== boss) {
        el.bossE = boss;
        el.bn.textContent = boss.def.name;
        el.bn.className = "tag t" + threatOf(boss);
        // a notch at each of its phase marks, none for a boss without them
        const bar = el.bh.parentNode;
        for (const n of bar.querySelectorAll(".mk")) n.remove();
        for (const m of boss.def.marks || []) {
          const n = document.createElement("span");
          n.className = "mk";
          n.style.left = m * 100 + "%";
          bar.appendChild(n);
        }
      }
      el.bh.style.width = sat(boss.hp / boss.def.hp) * 100 + "%";
      el.bp.style.width = sat(boss.posture / boss.def.posture) * 100 + "%";
    }
    // lock reticle
    const L =
      p.lock && !p.lock.dead
        ? R.toScreen(p.lock.x, p.lock.def.top * 0.55 + (p.lock.lv || 0) + p.lock.y, p.lock.z)
        : null;
    if (L) {
      el.ret.style.display = "block";
      el.ret.style.transform =
        "translate(" +
        L[0].toFixed(1) +
        "px," +
        L[1].toFixed(1) +
        "px) rotate(45deg)";
    } else el.ret.style.display = "none";
    // enemy names and bars: a name tag over a health and posture bar. A boss
    // on the big bar gets no slot, because that bar shows its name. One that
    // has not noticed the player yet gets the tag alone.
    let n = 0;
    const slot = (e) => {
      // a disguised one is drawn while hidden (vis) but has no tag
      if (n >= ebars.length || e.dead || !e.vis || e.hidden || e === boss) return;
      if (Math.hypot(e.x - p.x, e.z - p.z) > 26) return;
      const s = R.toScreen(e.x, (e.lv || 0) + e.def.top + 0.25, e.z);
      if (!s) return;
      // the name shows while looked at or locked, and fades after; the bars
      // show once it has noticed the player or been hurt
      const a = tagAlpha(e, e === lk || looked(e, s)),
        bars = e.aware || e.hp < e.def.hp;
      if (!bars && a <= 0) return;
      const b = ebars[n++],
        tier = threatOf(e);
      if (b.name !== e.def.name) {
        b.name = e.def.name;
        b.nm.textContent = b.name;
      }
      if (b.tier !== tier) {
        b.tier = tier;
        b.nm.className = "tag t" + tier;
      }
      b.d.style.display = "block";
      b.d.style.transform =
        "translate(" + (s[0] - 32).toFixed(1) + "px," + s[1].toFixed(1) + "px)";
      b.hp.style.width = sat(e.hp / e.def.hp) * 100 + "%";
      b.po.style.width = sat(e.posture / e.def.posture) * 100 + "%";
      b.d.classList.toggle("stag", e.state === "stagger");
      b.d.classList.toggle("nobar", !!e.def.boss);
      // a name coming in rises the last few pixels into place
      const ra = Math.round(a * 20) / 20;
      if (b.a !== ra) {
        b.a = ra;
        b.nm.style.opacity = ra;
        b.nm.style.marginBottom = (4 - 4 * (1 - ra)).toFixed(1) + "px";
      }
    };
    // the locked target goes first so a full pool never drops it
    const lk = p.lock && !p.lock.dead ? p.lock : null;
    tagT += dt;
    if (lk) slot(lk);
    for (const e of G.enemies) if (e !== lk) slot(e);
    for (let i = n; i < ebars.length; i++) ebars[i].d.style.display = "none";
    // prompt
    const ex =
      p.state !== "dead" && p.state !== "execute" ? nearestStaggered() : null;
    let pr = "";
    // only while struggling works (the Warden for two's hold: not while the
    // other player can break it)
    if (p.state === "held") {
      if (p.hold && holdMash(p.hold))
        pr = "<kbd>" + (PAD.active ? actKey("dodge") : TOUCH.on ? "DODGE" : keyName(BIND.dodge)) + "</kbd> Break free";
    } else if (ex) pr = "<kbd>" + (PAD.active ? actKey("light") : TOUCH.on ? "ATTACK" : keyName(BIND.light)) + "</kbd> Execute";
    else if (p.state === "free" && plaqueAt())
      pr = "<kbd>" + (PAD.active ? actKey("interact") : TOUCH.on ? "TAP" : keyName(BIND.interact)) + "</kbd> Inspect";
    // a lectern: Interact opens its book, the library's ledger or the tower's climbs
    else if (p.state === "free" && lecternAt())
      pr =
        "<kbd>" +
        (PAD.active ? actKey("interact") : TOUCH.on ? "TAP" : keyName(BIND.interact)) +
        "</kbd> Read the " +
        (lecternAt().book === "climbs" ? "climbs" : "ledger");
    if (el.pr !== pr) {
      el.pr = pr;
      el.prompt.innerHTML = pr;
      el.prompt.style.display = pr ? "block" : "none";
    }
    // Under touch the prompt is the layout's box, and its one line is made to
    // fit it: "Read the ledger" is wider than a phone's box at 20 px. Fitted
    // again when the text or the box changes, and only while it can be
    // measured (the HUD is hidden under the ledger).
    const fit = TOUCH.on && pr ? pr + "|" + el.prompt.style.width : "";
    if (el.prFit !== fit && (!fit || el.prompt.getClientRects().length)) {
      el.prFit = fit;
      el.prompt.style.fontSize = "";
      for (let f = 19; fit && f >= 11 && el.prompt.scrollWidth > el.prompt.clientWidth; f--) el.prompt.style.fontSize = f + "px";
    }
    plaqueCard();
    // messages
    for (const m of G.msgs) m.t -= dt;
    G.msgs = G.msgs.filter((m) => m.t > 0);
    const key = G.msgs.map((m) => m.text).join("|");
    if (key !== lastMsg) {
      lastMsg = key;
      el.msgs.innerHTML = G.msgs
        .map((m) => '<div class="m ' + m.cls + '">' + m.text + "</div>")
        .join("");
    }
    G.flashRed = Math.max(0, G.flashRed - dt * 1.6);
    G.flashWhite = Math.max(0, G.flashWhite - dt * 4);
    const low =
      p.hp < 30 && p.state !== "dead" ? 0.25 + 0.1 * Math.sin(G.t * 6) : 0;
    el.vigR.style.opacity = Math.max(G.flashRed, low).toFixed(2);
    el.vigW.style.opacity = (G.flashWhite * 0.35).toFixed(2);
    // only while playing: a menu opened mid-transition must not be blacked out
    el.fade.style.opacity = (G.state === "play" ? G.fade : 0).toFixed(2);
    // the hall and a world of blocks have nothing to explore, so no minimap
    const cave = G.zone === "cave";
    el.map.style.display = cave ? "" : "none";
    mapT -= dt;
    if (mapT <= 0 && cave) {
      mapT = 0.1;
      drawMap();
    }
  }
  // The labels on show, nearest first, as many as there are slots
  // (HUD_LABELS): a portal's rank over each portal within 16 m in sight and
  // in view, with " · Sealed" when it is sealed, and a doorway's name the same;
  // then the world's own labels that are near, in sight and in view. A shelf's letter is sealed while its
  // rank's portal is. Each is { d, text, sealed, letter, x, y, z }, its point
  // in the world. Read from the camera set now (R.setCam).
  function labelsOn() {
    const p = G.player,
      on = [];
    if (!p || !G.world) return on;
    if (G.zone === "hub") {
      const sees = G.world.losHigh || G.world.los;
      for (const q of G.world.portals.concat(G.world.doorways)) {
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (!(d < 16 && sees(p.x, p.z, q.x, q.z) && onScreen(q.x, 4.3, q.z))) continue;
        const name = portalName(q);
        on.push({ d, text: q.open ? name : name + " · Sealed", sealed: !q.open, letter: false, x: q.x, y: 4.3, z: q.z });
      }
    }
    const ports = G.world.portals || [];
    for (const l of G.world.labels || []) {
      if (!(labelSeen(l) && onScreen(l.x, l.y, l.z))) continue;
      const m = l.rank ? ports.find((o) => o.rank === l.rank) : null;
      on.push({ d: Math.hypot(l.x - p.x, l.z - p.z), text: l.text, sealed: !!l.rank && !(m && m.open), letter: !!l.rank, x: l.x, y: l.y, z: l.z });
    }
    on.sort((a, b) => a.d - b.d);
    return on.slice(0, HUD_LABELS);
  }
  // The labels are drawn in the scene (R.label), so a body or a wall in front
  // of one hides it (the owner, 2026-12-13: as the page's own text over the
  // canvas they showed over the player). render() calls this inside its
  // frame. A portal's name hangs centred above its point, a letter is
  // centred on it.
  function drawLabels() {
    if (G.state !== "play") return;
    for (const o of labelsOn()) {
      const im = labelImage(o.text, o.sealed, o.letter);
      R.label(im, o.x, o.y, o.z, 0.5, im.ay);
    }
  }
  // Each label's image, painted once in the page's own type and kept: the
  // portal's name in the body face, 13 px, 600, in capitals spaced 0.14 em,
  // vein (sealed: 400, bone at half); a shelf's letter in the display face,
  // 26 px, vein with a vein glow (sealed: 400, bone at half, no glow); both
  // with a dark halo, the text-shadows the page drew them with. Painted at
  // the game canvas's pixel ratio, so it is drawn pixel for pixel. A face
  // that loads later, or a new ratio, paints them again.
  const labelImgs = new Map();
  let labelRatio = 0;
  if (document.fonts) document.fonts.addEventListener("loadingdone", () => labelsForget());
  function labelsForget() {
    for (const im of labelImgs.values()) R.freeTex(im);
    labelImgs.clear();
  }
  function labelImage(text, sealed, letter) {
    const k = canvas.width / Math.max(1, canvas.clientWidth);
    if (k !== labelRatio) {
      labelsForget();
      labelRatio = k;
    }
    const key = (letter ? "L" : "P") + (sealed ? "s" : "o") + text;
    let im = labelImgs.get(key);
    if (im) return im;
    const face = letter
        ? getComputedStyle(document.documentElement).getPropertyValue("--display").trim()
        : getComputedStyle(document.body).fontFamily,
      px = letter ? 26 : 13,
      font = (sealed ? 400 : 600) + " " + px + "px " + face,
      ch = [...(letter ? text : text.toUpperCase())],
      gap = letter ? 0 : px * 0.14,
      lineH = Math.round(px * 1.2),
      pad = 14,
      cv = document.createElement("canvas"),
      g = cv.getContext("2d");
    g.font = font;
    const wid = ch.map((c) => g.measureText(c).width),
      W = wid.reduce((a, b) => a + b + gap, 0);
    cv.width = Math.ceil((W + pad * 2) * k);
    cv.height = Math.ceil((lineH + pad * 2) * k);
    g.scale(k, k);
    g.font = font;
    g.textBaseline = "middle";
    g.fillStyle = sealed ? "rgba(232, 226, 212, 0.5)" : "rgb(88, 224, 255)";
    // each shadow as the page drew it: [colour, blur, y offset]
    const shadows = letter
        ? sealed
          ? [["rgba(0, 0, 0, 0.9)", 2, 1]]
          : [["rgba(88, 224, 255, 0.55)", 12, 0], ["rgba(0, 0, 0, 0.9)", 2, 1]]
        : [["rgba(0, 0, 0, 0.95)", 10, 0], ["rgba(0, 0, 0, 0.9)", 2, 1]],
      write = () => {
        let x = pad;
        ch.forEach((c, i) => {
          g.fillText(c, x, pad + lineH / 2);
          x += wid[i] + gap;
        });
      };
    for (const [col, blur, y] of shadows) {
      g.shadowColor = col;
      g.shadowBlur = blur * k;
      g.shadowOffsetY = y * k;
      write();
    }
    g.shadowColor = "transparent";
    write();
    im = R.tex(cv);
    // the share of its height above the point: a name's line sits on it
    im.ay = letter ? 0.5 : (pad + lineH) / (lineH + pad * 2);
    labelImgs.set(key, im);
    return im;
  }
  // A point's place on the screen, or null off it (toScreen only rejects
  // points behind the camera).
  function onScreen(x, y, z) {
    const s = R.toScreen(x, y, z);
    if (
      !s ||
      s[0] < 0 ||
      s[1] < 0 ||
      s[0] > canvas.clientWidth ||
      s[1] > canvas.clientHeight
    )
      return null;
    return s;
  }
  // A world label is seen when the player is within its range, on the flat and
  // in height (LABEL_UP), and no wall
  // stands between it and the point on the floor beneath it, from the player
  // or from the eye (losHigh: the table, lectern and braziers stand lower
  // than any label; the eye may be in the corridor while the player is in
  // the room), and the line from the eye to it passes under every ceiling on
  // the way: the door's name hangs on the hall's side of the wall over the
  // door, and from the corridor or the room that wall is in the way though
  // the floor is open.
  function labelSeen(l) {
    const p = G.player,
      w = G.world;
    // none from far over it or under it, as of a section of the Lava Tower above
    if (bandGap(p.y, p.y + JUMP.body, l.y, l.y) > LABEL_UP) return false;
    if (Math.hypot(l.x - p.x, l.z - p.z) >= l.range) return false;
    // only the hall has losHigh; any other world with labels uses its los
    const c = R.cam,
      sees = w.losHigh || w.los;
    if (!sees(p.x, p.z, l.x, l.z) || !sees(c.x, c.z, l.x, l.z)) return false;
    const k = Math.ceil(Math.hypot(l.x - c.x, l.y - c.y, l.z - c.z) / 0.25);
    for (let j = 1; j < k; j++) {
      const t = j / k;
      if (lerp(c.y, l.y, t) >= w.ceilAt(lerp(c.x, l.x, t), lerp(c.z, l.z, t)))
        return false;
    }
    return true;
  }
  // The climb of the Lava Tower, in it only, where the score is elsewhere: the
  // timer, the difference to the best at the landing last taken, the best, the
  // section and how far down the lava is, in whole metres. Each is written
  // only when it changes.
  function climbHud() {
    const C = G.climb;
    el.climb.hidden = el.climbMore.hidden = !C;
    if (!C) return;
    const best = climbBest(C.lay),
      far = lavaUnder(G.player),
      split = C.split === null ? null : Math.round(C.split * 10) / 10,
      put = (e, text) => {
        e.hidden = !text;
        if (e.textContent !== text) e.textContent = text;
      };
    put(el.climbT, climbClock(C.t, true));
    put(el.climbSplit, split === null ? "" : (split < 0 ? "-" : "+") + Math.abs(split).toFixed(1));
    el.climbSplit.classList.toggle("ahead", split < 0);
    put(el.climbBest, best && best.climb ? "Best " + climbClock(best.climb.t, true) : "");
    put(el.climbSec, C.done ? "The top" : "Section " + (C.at + 1) + " of " + C.secs.length);
    put(el.climbLava, "Lava " + Math.floor(far + BLOCK_EPS) + " m");
    el.climbLava.classList.toggle("hot", far < LAVA.warn);
  }
  // The score and combo block, in a dungeon only. The score counts up to its
  // value; the combo shows while it has a hit, in its tier's colour. A new fx
  // (G.run.fxN moved) plays its animation once, none under reduced motion,
  // and while a break plays the block keeps what it showed.
  function scoreHud(dt) {
    const r = G.run,
      off = G.zone !== "cave";
    if (el.scOff !== off) {
      el.scOff = off;
      el.score.hidden = off;
    }
    // a new run (or points taken back) shows at once; a gain counts up
    if (r.score < sc.shown) sc.shown = sc.from = sc.to = r.score;
    else if (r.score !== sc.to) {
      sc.from = sc.shown;
      sc.to = r.score;
      sc.t = 0;
    }
    if (sc.shown !== sc.to) {
      sc.t += dt;
      const k = RM ? 1 : sat(sc.t / SCORE_UP);
      sc.shown = Math.round(sc.from + (sc.to - sc.from) * (1 - (1 - k) ** 3));
    }
    const sv = numText(sc.shown);
    if (el.sv !== sv) {
      el.sv = sv;
      el.scoreV.textContent = sv;
    }
    const c = el.combo;
    if (r.fxN !== sc.fxN) {
      sc.fxN = r.fxN;
      const f = r.fx === "break" ? "brk" : r.fx;
      if (!RM && FX_T[f]) {
        c.classList.remove("up", "down", "brk");
        // restart it if the same one is still playing
        void c.offsetWidth;
        c.classList.add(f);
        sc.fxC = f;
        sc.fxT = FX_T[f];
      }
    }
    // A break that ends hides the block at once, with no fade: under touch
    // it moved the row and the meter, not #combo, and they come back as it
    // ends, so a fade of #combo would show them (x1, 0 hits) for 0.2 s
    let cut = false;
    if (sc.fxC) {
      sc.fxT -= dt;
      if (sc.fxT <= 0 || RM) {
        cut = sc.fxC === "brk";
        if (cut) c.style.transition = "none";
        c.classList.remove(sc.fxC);
        sc.fxC = "";
      }
    }
    if (sc.fxC === "brk") return;
    const k = r.tier,
      N = chainLen(G.player.cls),
      key = [r.hits > 0, k, r.hits, N].join("|");
    if (el.cKey !== key) {
      el.cKey = key;
      c.classList.toggle("show", r.hits > 0);
      for (let i = 0; i < 4; i++) c.classList.toggle("t" + i, i === Math.min(k, 3));
      el.comboX.textContent = "×" + 2 ** k;
      el.comboN.textContent = r.hits;
      el.comboNext.textContent = "NEXT ×" + 2 ** (k + 1) + " AT " + tierNeed(N, k + 1);
    }
    if (cut) {
      void c.offsetWidth;
      c.style.transition = "";
    }
    const mw = (sat(r.meter) * 100).toFixed(1) + "%";
    if (el.mw !== mw) {
      el.mw = mw;
      el.comboF.style.width = mw;
    }
  }
  // The sewer's water as the map shows it: every other grid point of every
  // body of water, in a room or tunnel the player has seen. Each point is tied
  // once to its room (inside the room's box) or else to the nearest tunnel,
  // and worlds without bodies of water give nothing.
  const mapPts = new WeakMap();
  function mapWater(w) {
    if (!w.bodies || !w.bodies.length) return [];
    let pts = mapPts.get(w);
    if (!pts) {
      pts = [];
      for (let j = 0; j <= w.H; j += 2)
        for (let i = 0; i <= w.W; i += 2) {
          const x = i + w.minX,
            z = j + w.minZ;
          if (w.bodyAt(x, z) < 0) continue;
          let node = -1,
            edge = -1;
          for (const n of w.nodes) {
            const inside =
              n.kind === "boss"
                ? Math.hypot(x - n.x, z - n.z) < n.r
                : Math.abs(x - n.x) <= n.hw && Math.abs(z - n.z) <= n.hd;
            if (inside) {
              node = n.id;
              break;
            }
          }
          if (node < 0) {
            let best = 36;
            w.edges.forEach((e, ei) => {
              for (const q of e.pts) {
                const d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z);
                if (d < best) {
                  best = d;
                  edge = ei;
                }
              }
            });
            if (edge < 0) continue;
          }
          pts.push({ x, z, node, edge });
        }
      mapPts.set(w, pts);
    }
    return pts.filter((q) =>
      q.node >= 0 ? w.nodes[q.node].seen : w.edges[q.edge].seen,
    );
  }
  // a rounded box path for a sewer room, from its centre and half sizes
  function roomPath(g, x0, y0, x1, y1, r) {
    r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
    g.moveTo(x0 + r, y0);
    g.arcTo(x1, y0, x1, y1, r);
    g.arcTo(x1, y1, x0, y1, r);
    g.arcTo(x0, y1, x0, y0, r);
    g.arcTo(x0, y0, x1, y0, r);
    g.closePath();
  }
  function drawMap() {
    const c = el.map,
      g = c.getContext("2d"),
      w = G.world,
      p = G.player,
      S = c.width;
    const sc = (S - 16) / Math.max(w.W - 40, w.H - 40),
      ox = 8 - (w.minX + 20) * sc,
      oz = 8 - (w.minZ + 20) * sc;
    const X = (x) => S - (x * sc + ox),
      Z = (z) => S - (z * sc + oz);
    g.clearRect(0, 0, S, S);
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "rgba(150,190,205,0.55)";
    g.lineWidth = 3.2;
    for (const e of w.edges) {
      if (!e.seen) continue;
      g.beginPath();
      e.pts.forEach((q, i) =>
        i ? g.lineTo(X(q.x), Z(q.z)) : g.moveTo(X(q.x), Z(q.z)),
      );
      g.stroke();
    }
    for (const n of w.nodes) {
      if (!n.seen) continue;
      g.beginPath();
      // a sewer room is a rounded box; the boss cavern and cave rooms round
      if (n.hw && n.kind !== "boss")
        roomPath(
          g,
          X(n.x + n.hw),
          Z(n.z + n.hd),
          X(n.x - n.hw),
          Z(n.z - n.hd),
          SEWER.corner * sc,
        );
      else g.arc(X(n.x), Z(n.z), n.r * sc, 0, TAU);
      g.fillStyle =
        n.kind === "boss" ? "rgba(216,67,46,0.5)" : "rgba(150,190,205,0.4)";
      g.fill();
    }
    const wet = mapWater(w);
    if (wet.length) {
      // one path, so squares that touch do not darken each other
      g.beginPath();
      const s2 = 2 * sc;
      for (const q of wet) g.rect(X(q.x) - s2 / 2, Z(q.z) - s2 / 2, s2, s2);
      g.fillStyle = "rgba(70,160,150,0.5)";
      g.fill();
    }
    for (const sh of w.shrines) {
      if (!w.nodes[sh.node].seen) continue;
      g.fillStyle = sh.lit ? "#ffb347" : "#6f8fb8";
      g.beginPath();
      g.arc(X(sh.x), Z(sh.z), 3, 0, TAU);
      g.fill();
    }
    if (G.gate) {
      g.strokeStyle = "#58e0ff";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(X(G.gate.x), Z(G.gate.z), 5, 0, TAU);
      g.stroke();
    }
    // player arrow (map x is mirrored so that it matches the camera's handedness)
    const px = X(p.x),
      pz = Z(p.z),
      a = p.yaw;
    g.fillStyle = "#e8e2d4";
    g.beginPath();
    const pt = (ang, r) => [px - Math.sin(ang) * r, pz - Math.cos(ang) * r];
    let q = pt(a, 6);
    g.moveTo(q[0], q[1]);
    q = pt(a + 2.5, 4.5);
    g.lineTo(q[0], q[1]);
    q = pt(a - 2.5, 4.5);
    g.lineTo(q[0], q[1]);
    g.closePath();
    g.fill();
  }
  // the plaque card: content when it changes, then its place and size, from
  // the plaque on screen at k 0 to the middle of the screen at k 1
  let plKey = "";
  // text for innerHTML
  function esc(t) {
    return String(t).replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
  }
  function plaqueCard() {
    const i = G.insp,
      d = el.plaque;
    if (!i || G.state !== "play") {
      d.style.display = "none";
      d.classList.remove("flare");
      plKey = "";
      return;
    }
    const q = i.q,
      open = q.cls && classOpen(q.cls),
      code = q.cls && PLAQUE_CODES[q.cls],
      n = code && !open ? code.len : 0,
      got = Math.min(n, i.syms.length),
      // what was pressed, in the notation of the input in use
      shown = codeText(i.syms.slice(i.syms.length - got)),
      close = closeName(),
      key = [q.id, open, got, close, shown.join(" ")].join("|");
    if (key !== plKey) {
      plKey = key;
      d.classList.toggle("sealed", !q.cls);
      d.classList.toggle("locked", !!q.cls && !open);
      d.classList.toggle("open", !!open);
      const col = q.cls ? CLASSES[q.cls].col : [0.7, 0.72, 0.78];
      d.style.setProperty(
        "--pc",
        "rgb(" + col.map((v) => Math.round(Math.sqrt(sat(v)) * 255)).join(",") + ")",
      );
      if (open) {
        const c = CLASSES[q.cls];
        el.plTitle.textContent = c.name;
        el.plBody.innerHTML =
          "<div><i>" + c.tag + "</i></div>" +
          c.kit.map((k) => "<div><b>" + k[0] + "</b>" + k[1] + "</div>").join("");
      } else {
        el.plTitle.textContent = PLAQUE_TEXT[q.id] || "Sealed";
        el.plBody.textContent = "";
      }
      let m = "";
      for (let j = 0; j < n; j++)
        m += j < got ? '<b class="on">' + esc(shown[j]) + "</b>" : "<u></u>";
      el.plMarks.innerHTML = m;
      el.plClose.innerHTML = close;
    }
    const k = smooth(i.k),
      W = canvas.clientWidth,
      H = canvas.clientHeight,
      s = R.toScreen(q.x, PLAQUE_Y, q.z) || [W / 2, H / 2],
      // under touch the layout gives the card its box, clear of the buttons
      L = TOUCH.on && TOUCH.layout,
      cx = L ? L.close.x + L.close.w / 2 : W / 2,
      cy = L ? L.close.y + L.close.h / 2 : H / 2,
      x = lerp(s[0], cx, k),
      y = lerp(s[1], cy, k);
    if (i.flare) {
      // restart the flare on a fresh unlock
      i.flare = false;
      d.classList.remove("flare");
      void d.offsetWidth;
      d.classList.add("flare");
    }
    d.style.display = "flex";
    d.style.opacity = k.toFixed(3);
    d.style.transform =
      "translate(" + (x - d.offsetWidth / 2).toFixed(1) + "px," +
      (y - d.offsetHeight / 2).toFixed(1) + "px) scale(" + lerp(0.1, 1, k).toFixed(3) + ")";
  }
  // what closes the plaque: Interact, or pausing when Interact's key is also
  // a code key and so enters the code instead
  function closeName() {
    if (TOUCH.on && !PAD.active) return "Tap the plaque to close";
    const a = PAD.active ? PAD_BIND : BIND,
      ik = a.interact,
      // those presses enter a symbol first, so Interact never sees them
      shared = ["dodge", "heal", "tool", "fwd", "back", "left", "right"].some((x) => a[x] && a[x] === ik);
    if (!shared) return "<kbd>" + actKey("interact") + "</kbd> Close";
    return "<kbd>" + (PAD.active ? padName("P:9", PAD.fam) : G.noLock ? "P" : "Esc") + "</kbd> Close";
  }
  function hint() {
    if (!el || !G.player) return;
    const c = G.player.cls,
      k = actKey;
    el.hint.textContent =
      k("light") +
      " attack · " +
      k("heavy") +
      " heavy · " +
      k("guard") +
      " guard, tap to parry · " +
      k("dodge") +
      " dodge · " +
      // the jump only while it works (height.md)
      (jumpOn() ? k("jump") + " jump · " : "") +
      k("lock") +
      " lock on · " +
      // neither is named where it does nothing (the Lava Tower)
      (noKit()
        ? ""
        : k("special") + " " + c.special.name.toLowerCase() + " · " + k("tool") + " " + c.tool.name.toLowerCase() + " · ") +
      k("heal") +
      " heal";
  }
  return { init, update, hint, mapWater, labelsOn, drawLabels };
})();
