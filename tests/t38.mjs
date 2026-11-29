// Glowcap Grove's layout (genGrove) and its exit in the heart glade.
// Run with: SCRIPT=$PWD/tests/t38.mjs node test.mjs smoke
// Every step returns an object with a boolean `pass`.
const step = (name, body) => ({ name, eval: `(() => { const { G, cam } = DF; G.manual = true; ${body} })()` });
const astep = (name, body) => ({ name, eval: `(async () => { const { G, cam } = DF; G.manual = true; ${body} })()` });
// a Grove run from a seed
const grove = (name, body, seed = 5) => step(name, `DF.newRun(${seed}, "grove"); DF.show("play"); G.state = "play";
  const w = G.world, p = G.player, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const look = (x, z, yaw, pitch) => { p.x = x; p.z = z; p.yaw = yaw; cam.yaw = yaw; cam.pitch = pitch; cam.px = x; cam.pz = z; cam.cd = 5.6; for (const e of G.enemies) e.x += 500; return { pass: true }; };
  ${body}`);
// Groves 1, 5, 7 and 99, built once for the layout steps
const SEEDS = "[1, 5, 7, 99]",
  groves = `const gen = (s) => ((window.__groves ||= {})[s] ||= DF.genGrove(s));`;
// the camera placed and pulled in as camUpdate does (t22, t31)
const camAt = `const camAt = (x, z, yaw, pitch, D) => { const fx = Math.sin(yaw), fz = Math.cos(yaw); let so = 0.6; if (w.fieldAt(x - fz * so, z + fx * so) < 0.5) so = 0;
      const vx = x - fz * so, vz = z + fx * so, cp = Math.cos(pitch), sp = Math.sin(pitch); let t = 1;
      for (let i = 1; i <= 16; i++) { const u = i / 16, X = vx - fx * cp * D * u, Y = 1.62 + sp * D * u, Z = vz - fz * cp * D * u; if (w.fieldAt(X, Z) < 0.4 || Y > w.ceilAt(X, Z) - 0.4 || Y < 0.35) { t = (i - 1) / 16; break; } }
      const cd = Math.max(0.6, D * t); return [vx - fx * cp * cd, vz - fz * cp * cd]; };`;
export default [
  grove("25 glades, every one reachable, path ends at the heart", `const n = w.nodes;
  const reach = n.every((o) => w.route(w.spawn.x, w.spawn.z, o.x, o.z, 0.5) !== null);
  const h = w.path[w.path.length - 1];
  const kinds = n.every((o) => ["start", "glade", "rest", "heart"].includes(o.kind)) && n[0].kind === "start";
  return { pass: n.length === 25 && reach && w.heart.node === h && n[h].kind === "heart" && w.boss === null && w.grove === true && kinds,
    n: n.length, reach, heart: w.heart, h, boss: w.boss };`),
  step("every world has heart, stalks and props", `const ok = (w) => w.heart === null && Array.isArray(w.stalks) && w.stalks.length === 0 && Array.isArray(w.props) && w.props.length === 0;
  DF.newRun(99); const cave = ok(G.world); DF.newRun(99, "cave", true); const big = ok(G.world);
  const sewer = ok(DF.genSewer(5)), hall = ok(DF.genHub()), g = DF.genGrove(5);
  const grove = !!g.heart && g.stalks.length > 0 && Array.isArray(g.props) && g.props.length === 0;
  return { pass: cave && big && sewer && hall && grove, cave, big, sewer, hall, grove };`),
  step("tunnels twist more than the cave's", `${groves}
  const ratio = (w) => w.edges.map((e) => { let l = 0; for (let i = 1; i < e.pts.length; i++) l += Math.hypot(e.pts[i].x - e.pts[i - 1].x, e.pts[i].z - e.pts[i - 1].z);
    const a = w.nodes[e.a], b = w.nodes[e.b]; return l / Math.hypot(a.x - b.x, a.z - b.z); });
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  let gr = [], cr = [], few = 0;
  for (const s of [1, 7, 99]) { const g = gen(s); gr = gr.concat(ratio(g)); few += g.edges.filter((e) => e.pts.length < 4).length; DF.newRun(s); cr = cr.concat(ratio(G.world)); }
  const grove = mean(gr), cave = mean(cr);
  return { pass: grove > cave + 0.05 && few === 0, grove: +grove.toFixed(3), cave: +cave.toFixed(3), few };`),
  step("glades have alcoves", `${groves} const bad = []; let n = 0;
  for (const s of ${SEEDS}) { const w = gen(s);
    for (const o of w.nodes) { if (o.kind === "start" || o.kind === "heart") { if (o.alcoves.length) bad.push([s, o.id, o.kind, "has"]); continue; }
      n++; if (!(o.alcoves.length >= 1 && o.alcoves.length <= 3)) bad.push([s, o.id, o.alcoves.length]);
      for (const a of o.alcoves) if (!(w.fieldAt(a.x, a.z) > 0.5)) bad.push([s, o.id, "shut", +w.fieldAt(a.x, a.z).toFixed(2)]); } }
  return { pass: bad.length === 0 && n > 0, n, bad: bad.slice(0, 8) };`),
  step("stalks are solid", `${groves} const bad = [], per = {};
  for (const s of ${SEEDS}) { const w = gen(s);
    for (const t of w.stalks) {
      if (!(w.fieldAt(t.x, t.z) < 0)) bad.push([s, "open", t.x, t.z]);
      if (w.los(t.x - t.r - 1, t.z, t.x + t.r + 1, t.z)) bad.push([s, "seen through", t.x, t.z]);
      for (const q of [...w.spawns, ...w.shrines]) if (Math.hypot(q.x - t.x, q.z - t.z) < t.r + 1) bad.push([s, "crowded", t.x, t.z, q.type || "shrine"]);
    }
    per[s] = +(w.stalks.length / w.nodes.length).toFixed(2); }
  return { pass: bad.length === 0 && Object.values(per).every((m) => m >= 2), per, bad: bad.slice(0, 8) };`),
  step("rest points every third glade", `${groves} const bad = [];
  for (const s of ${SEEDS}) { const w = gen(s), L = w.path.length; let want = 1; for (let k = 3; k < L - 1; k += 3) want++;
    const rest = w.shrines.slice(1).every((q) => w.nodes[q.node].kind === "rest");
    const kinds = w.nodes.filter((o) => o.kind === "rest").length === want - 1;
    if (!(w.shrines.length === want && w.shrines[0].lit && w.shrines[0].node === 0 && rest && kinds)) bad.push([s, L, want, w.shrines.length]); }
  return { pass: bad.length === 0, bad };`),
  step("spawns stand on open floor and the heart holds the biggest pack", `${groves} const bad = [], got = {};
  for (const s of ${SEEDS}) { const w = gen(s), cnt = {};
    for (const q of w.spawns) { cnt[q.node] = (cnt[q.node] || 0) + 1;
      if (!(w.fieldAt(q.x, q.z) > 0.6)) bad.push([s, "floor", q.type, +w.fieldAt(q.x, q.z).toFixed(2)]);
      const k = w.nodes[q.node] && w.nodes[q.node].kind; if (k !== "glade" && k !== "heart") bad.push([s, "in a " + k, q.node]);
      if (!["husk", "brute", "spit"].includes(q.type)) bad.push([s, "type", q.type]); }
    const h = cnt[w.heart.node] || 0, most = Math.max(...Object.values(cnt));
    const empty = w.nodes.filter((o) => o.kind === "glade" && !cnt[o.id]).length;
    got[s] = { heart: h, most, n: w.spawns.length };
    if (!(h >= 3 && h >= most) || empty) bad.push([s, "heart", h, most, empty]); }
  return { pass: bad.length === 0, got, bad: bad.slice(0, 8) };`),
  step("builds in under 2 s", `const t = performance.now(); DF.genGrove(11); const ms = Math.round(performance.now() - t); return { pass: ms < 2000, ms };`),
  // as t22 and t31: every 2 m on the way to the heart at four headings, five
  // spots in every glade at eight and every third point of every tunnel at
  // four. Every walkable point in sight within the cut must be in a listed piece
  step("everything the camera can see is in a drawn piece", `const out = { views: 0, miss: 0, bad: [] };
  for (const s of [2, 5, 9]) { DF.newRun(s, "grove"); const w = G.world, P = [], bn = w.heart, cut = w.cut;
    ${camAt}
    const r = [w.spawn, ...w.route(w.spawn.x, w.spawn.z, bn.x, bn.z, 0.6)];
    for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], L = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z); for (let t = 0; t < L; t += 2) P.push([a.x + ((b.x - a.x) * t) / L, a.z + ((b.z - a.z) * t) / L, yaw, 4]); }
    for (const n of w.nodes) for (const [u, v] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) P.push([n.x + u * n.r, n.z + v * n.r, 0.3, 8]);
    for (const e of w.edges) for (let i = 0; i < e.pts.length; i += 3) P.push([e.pts[i].x, e.pts[i].z, 0.7, 4]);
    for (const [x, z, y0, nh] of P) { if (w.fieldAt(x, z) < 0.5) continue; const inHeart = Math.hypot(x - bn.x, z - bn.z) < bn.r + 4;
      for (let h = 0; h < nh; h++) for (const D of inHeart ? [DF.cam.dist, DF.cam.dist * 1.35] : [DF.cam.dist]) { const yaw = y0 + (h * 2 * Math.PI) / nh, [cx, cz] = camAt(x, z, yaw, h % 2 ? 0.45 : 0.1, D);
        const ids = new Set(DF.visiblePieces(w, cx, cz, x, z, false) || []); out.views++;
        look: for (let X = cx - cut; X <= cx + cut; X += 1) for (let Z = cz - cut; Z <= cz + cut; Z += 1) { const id = w.pieceAt(X, Z);
          if (id < 0 || ids.has(id) || (X - cx) ** 2 + (Z - cz) ** 2 > cut * cut || !(w.fieldAt(X, Z) > 0) || !w.los(cx, cz, X, Z)) continue;
          out.miss++; if (out.bad.length < 8) out.bad.push({ s, at: [Math.round(x), Math.round(z)], yaw: +yaw.toFixed(2), id, d: Math.round(Math.hypot(X - cx, Z - cz)) }); break look; } } } }
  return { pass: out.miss === 0 && out.views > 2000, ...out };`),
  // 20 points along the way to the heart in three seeds, two frames drawn at
  // each: the most world triangles drawn in a frame stays within E cave 99's
  // whole count
  astep("no frame draws more than the whole of E cave 99", `
    DF.newRun(99); const cap = G.world.pos.length / 9, frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    let most = 0, at = null, fewest = 1e9, whole = 0;
    for (const s of [2, 5, 9]) { DF.newRun(s, "grove"); DF.show("play"); G.state = "play"; const w = G.world, p = G.player, h = w.heart; for (const e of G.enemies) e.x += 500;
      whole = Math.max(whole, w.pos.length / 9);
      const r = [w.spawn, ...w.route(w.spawn.x, w.spawn.z, h.x, h.z, 0.6)], cum = [0];
      for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + Math.hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z));
      for (let k = 0; k < 20; k++) { const d = (cum[cum.length - 1] * (k + 0.5)) / 20; let i = 1; while (i < r.length - 1 && cum[i] < d) i++;
        const a = r[i - 1], b = r[i], t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
        p.x = a.x + (b.x - a.x) * t; p.z = a.z + (b.z - a.z) * t; p.yaw = Math.atan2(b.x - a.x, b.z - a.z);
        cam.yaw = p.yaw; cam.pitch = 0.3; cam.px = p.x; cam.pz = p.z; await frame(); await frame();
        const n = DF.R.stats.tris; if (n > most) { most = n; at = [s, k]; } fewest = Math.min(fewest, n); } }
    return { pass: most <= cap && fewest > 0, most, cap, at, fewest, whole };`),
  grove("the exit opens when the heart's visible pack is dead", `const h = w.heart, n0 = DF.runsAll().length;
  p.hp = p.maxHp = 1e9;
  DF.sim(0.2); const shut = G.gate === null;
  const mine = G.enemies.filter((e) => e.node === h.node && !e.dead);
  mine[0].hidden = true; for (const e of mine.slice(1)) DF.kill(e);
  DF.sim(0.2); const open = !!G.gate && G.gate.x === h.x && G.gate.z === h.z;
  p.x = h.x; p.z = h.z; p.state = "free";
  DF.sim(1.5, () => G.state !== "win");
  const c = { shut, pack: mine.length, open, win: G.state === "win", noBoss: G.bossDead === false, noRecord: DF.runsAll().length === n0 };
  return { pass: shut && mine.length >= 3 && open && c.win && c.noBoss && c.noRecord, c };`),
  step("a Grove run is not a clear and the arch stays sealed", `
  return { pass: G.gid === "grove" && G.state === "win" && DF.archOpen(DF.gateDef("grove"), false) === false && !DF.gateCleared("grove") };`),
  // ---- for looking at ----
  // the whole Grove from above, drawn from its field: rock dark, floor by
  // its distance from the wall, stalks white, alcove centres cyan, spawns
  // red, shrines amber and the heart blue
  { ...grove("the Grove from above, for looking at", `const c = document.createElement("canvas"), k = 3; c.id = "t38top"; c.width = (w.W + 1) * k; c.height = (w.H + 1) * k;
    c.style.cssText = "position:fixed;left:0;top:0;z-index:99;height:100vh;background:#000;image-rendering:pixelated"; const g = c.getContext("2d");
    for (let j = 0; j <= w.H; j++) for (let i = 0; i <= w.W; i++) { const f = w.F[j * (w.W + 1) + i]; if (f <= 0) continue; const v = Math.min(1, f / 8);
      g.fillStyle = "rgb(" + Math.round(40 + 60 * v) + "," + Math.round(70 + 120 * v) + "," + Math.round(40 + 50 * v) + ")"; g.fillRect(i * k, (w.H - j) * k, k, k); }
    const dot = (x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc((x - w.minX) * k, (w.H - (z - w.minZ)) * k, r * k, 0, 7); g.fill(); };
    for (const t of w.stalks) dot(t.x, t.z, t.r, "#fff");
    for (const n of w.nodes) for (const a of n.alcoves) dot(a.x, a.z, 0.8, "#4df");
    for (const q of w.spawns) dot(q.x, q.z, 0.8, "#f44");
    for (const q of w.shrines) dot(q.x, q.z, 1.2, "#fb4");
    dot(w.heart.x, w.heart.z, 1.6, "#48f");
    document.body.appendChild(c); return { pass: true, W: w.W, H: w.H, stalks: w.stalks.length };`), wait: 300, shot: "grove_top" },
  { ...grove("a glade with stalks, for looking at", `const t38 = document.getElementById("t38top"); if (t38) t38.remove();
    const n = w.nodes.filter((o) => o.kind === "glade").sort((a, b) => w.stalks.filter((t) => D(t, b) < b.r).length - w.stalks.filter((t) => D(t, a) < a.r).length)[0];
    return { ...look(n.x, n.z - n.r * 0.6, 0, 0.3), n: n.id };`), wait: 400, shot: "grove_glade" },
  { ...grove("a twisting tunnel, for looking at", `const e = w.edges.slice().sort((a, b) => b.pts.length - a.pts.length)[0], A = w.nodes[e.a];
    const out = e.pts.filter((q) => D(q, A) > A.r + 4), q0 = out[1], q1 = out[3];
    return { ...look(q0.x, q0.z, Math.atan2(q1.x - q0.x, q1.z - q0.z), 0.2), e: [e.a, e.b] };`), wait: 400, shot: "grove_tunnel" },
];
