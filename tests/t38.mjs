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
// what the Grove's packs hold, and its specials (Task 6)
const GROVE_TYPES = `["ohusk", "obrute", "ospit", "puffer", "crawler", "wailcap", "lurkcap"]`,
  SPECIALS = `["puffer", "crawler", "wailcap", "lurkcap"]`;
// Groves 1, 5, 7 and 99, built once for the layout steps
const SEEDS = "[1, 5, 7, 99]",
  groves = `const gen = (s) => ((window.__groves ||= {})[s] ||= DF.genGrove(s));`;
// the camera placed and pulled in as camUpdate does (t22, t31)
const camAt = `const camAt = (x, z, yaw, pitch, D) => { const fx = Math.sin(yaw), fz = Math.cos(yaw); let so = 0.6; if (w.fieldAt(x - fz * so, z + fx * so) < 0.5) so = 0;
      const vx = x - fz * so, vz = z + fx * so, cp = Math.cos(pitch), sp = Math.sin(pitch); let t = 1;
      for (let i = 1; i <= 16; i++) { const u = i / 16, X = vx - fx * cp * D * u, Y = 1.62 + sp * D * u, Z = vz - fz * cp * D * u; if (w.fieldAt(X, Z) < 0.4 || Y > w.ceilAt(X, Z) - 0.4 || Y < 0.35) { t = (i - 1) / 16; break; } }
      const cd = Math.max(0.6, D * t); return [vx - fx * cp * cd, vz - fz * cp * cd]; };`;
// The see-through steps' kit (after t32's canvas read). findView(w, kind,
// place) finds a prop of that kind in a glade or the heart and a heading
// whose place(prop, dx, dz) gives the player P on open floor and the eye E
// in the open under the ceiling, in sight of each other with no stalk and
// no other tall cap or curtain near the line. see(pick) pins the camera at
// E looking at P, and the lights and the see-through segment to those of
// the frame drawn with the player, then reads that frame and the one with
// the player 40 m off, with R.seeOff false and then true.
const seeKit = `const R = DF.R, R0 = (window.__R0 ||= { setCam: R.setCam, setLights: R.setLights, setSee: R.setSee, end: R.end });
  const unpin = () => { Object.assign(R, R0); R.seeOff = false; }; unpin();
  const segD = (q, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(q.x - a.x - dx * t, q.z - a.z - dz * t); };
  const findView = (w, kind, place) => { for (const c of w.props) { if (c.kind !== kind || !w.nodes.some((n) => (n.kind === "glade" || n.kind === "heart") && Math.hypot(c.x - n.x, c.z - n.z) < n.r - 2)) continue;
      for (let k = 0; k < 16; k++) { const yaw = (k * Math.PI) / 8, dx = Math.sin(yaw), dz = Math.cos(yaw), { P, E } = place(c, dx, dz);
        if (w.fieldAt(P.x, P.z) < 1.2 || w.fieldAt(E.x, E.z) < 0.6 || E.y > w.ceilAt(E.x, E.z) - 0.4 || !w.los(E.x, E.z, P.x, P.z)) continue;
        if (w.stalks.some((t) => segD(t, E, P) < t.r + 1)) continue;
        if (w.props.some((q) => q !== c && (q.kind === "tall" || q.kind === "curtain") && segD(q, E, P) < q.r + 1)) continue;
        return { c, P, E, dx, dz }; } } return null; };
  const see = async ({ P, E, dx, dz }) => { const p = G.player; let mode = "with", L = null, S = null, box = null, seg = true;
    R.setCam = () => R0.setCam(E.x, E.y, E.z, P.x, 1.0, P.z, 1.08);
    R.setLights = (list) => { if (mode === "with") L = list.map((o) => ({ ...o, c: o.c.slice() })); R0.setLights(L); };
    R.setSee = (a, b) => { if (mode === "with") { S = [{ x: a.x, y: a.y, z: a.z }, { x: b.x, y: b.y, z: b.z }];
        seg = seg && Math.abs(a.x - R.cam.x) + Math.abs(a.y - R.cam.y) + Math.abs(a.z - R.cam.z) < 1e-4 && Math.abs(b.x - p.x) + Math.abs(b.y - 1.1) + Math.abs(b.z - p.z) < 1e-4; }
      R0.setSee(S[0], S[1]); };
    const grab = () => new Promise((res, rej) => { const late = setTimeout(() => { R.end = R0.end; rej(new Error("no frame drawn in 15 s")); }, 15000);
      R.end = function () { R0.end.apply(this, arguments); R.end = R0.end; clearTimeout(late);
        const c = document.getElementById("c"), k = c.width / c.clientWidth;
        if (!box) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          for (const sx of [-0.35, 0.35]) for (const sz of [-0.35, 0.35]) for (const sy of [0.05, 1.8]) { const q = R.toScreen(P.x + sx, sy, P.z + sz); if (!q) continue;
            x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
          box = [Math.max(0, Math.floor(x0 * k)), Math.max(0, Math.floor(y0 * k)), Math.min(c.width, Math.ceil(x1 * k)), Math.min(c.height, Math.ceil(y1 * k))]; }
        const cv = document.createElement("canvas"); cv.width = c.width; cv.height = c.height; const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(c, 0, 0);
        res(x.getImageData(box[0], box[1], box[2] - box[0], box[3] - box[1]).data); }; });
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 24) n++; return n / (a.length / 4); };
    const pair = async (off) => { R.seeOff = off; mode = "with"; p.x = P.x; p.z = P.z; p.yaw = Math.atan2(dx, dz); await grab(); const a = await grab();
      mode = "without"; p.x = P.x + dx * 40; p.z = P.z + dz * 40; await grab(); const b = await grab(); p.x = P.x; p.z = P.z; return diff(a, b); };
    try { const diffOn = +(await pair(false)).toFixed(3), diffOff = +(await pair(true)).toFixed(3); return { diffOn, diffOff, seg, box }; }
    finally { mode = "with"; unpin(); } };`;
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
  const grove = !!g.heart && g.stalks.length > 0 && Array.isArray(g.props) && g.props.length > 0;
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
      const k = q.node === -1 ? "tunnel" : w.nodes[q.node] && w.nodes[q.node].kind; if (k !== "glade" && k !== "heart" && k !== "tunnel") bad.push([s, "in a " + k, q.node]);
      if (!${GROVE_TYPES}.includes(q.type)) bad.push([s, "type", q.type]); }
    delete cnt[-1]; const h = cnt[w.heart.node] || 0, most = Math.max(...Object.values(cnt));
    const empty = w.nodes.filter((o) => o.kind === "glade" && !cnt[o.id]).length;
    got[s] = { heart: h, most, n: w.spawns.length };
    if (!(h >= 3 && h >= most) || empty) bad.push([s, "heart", h, most, empty]); }
  return { pass: bad.length === 0, got, bad: bad.slice(0, 8) };`),
  // Task 6: the Grove's own packs, against the cave's
  step("every fight glade holds a special, a third a wailcap, and the heart the hardest pack", `${groves} const bad = [], got = {}, D = DF.EDEF, SP = ${SPECIALS};
  let gn = 0, gs = 0, cn = 0, cs = 0, posts = 0, crawlers = 0;
  for (const s of [1, 7, 99]) { const w = gen(s), fight = w.nodes.filter((o) => o.kind === "glade" || o.kind === "heart"), caps = w.props.filter((q) => q.kind === "cap");
    const of = (o) => w.spawns.filter((q) => q.node === o.id), sum = (o) => of(o).reduce((t, q) => t + D[q.type].threat + 1, 0);
    let wail = 0;
    for (const o of fight) { const pk = of(o); gn++; gs += pk.length;
      if (!pk.some((q) => SP.includes(q.type))) bad.push([s, "no special", o.id]);
      if (pk.some((q) => q.type === "wailcap")) wail++; }
    if (wail < Math.ceil(fight.length / 3)) bad.push([s, "wailcaps", wail, fight.length]);
    for (const q of w.spawns) { if (["husk", "brute", "spit"].includes(q.type)) bad.push([s, "cave type", q.type]);
      if (q.type === "lurkcap" && !caps.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < 2)) bad.push([s, "lurkcap alone", Math.round(q.x), Math.round(q.z)]);
      if (q.node === -1) { posts++; if (q.type === "crawler") crawlers++; } }
    const hn = w.nodes[w.heart.node], hs = sum(hn), top = Math.max(...fight.filter((o) => o !== hn).map(sum)), seen = of(hn).filter((q) => !D[q.type].ambush).length;
    if (hs < top || seen < 3) bad.push([s, "heart", hs, top, seen]);
    got[s] = { glades: fight.length, wail, heart: hs, top, seen };
    DF.newRun(s); const cw = G.world;
    for (const o of cw.nodes) if (o.kind === "room") { cn++; cs += cw.spawns.filter((q) => q.node === o.id).length; } }
  const grove = gs / gn, cave = cs / cn;
  if (grove < cave * 1.2) bad.push(["mean", +grove.toFixed(2), +cave.toFixed(2)]);
  if (!crawlers) bad.push(["no crawler posts", posts]);
  return { pass: bad.length === 0, got, grove: +grove.toFixed(2), cave: +cave.toFixed(2), posts, crawlers, bad: bad.slice(0, 8) };`),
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
  // ---- the dressing (Task 3) ----
  step("props are scenery and plenty", `${groves} const bad = [], got = {}, KINDS = ["cap", "tall", "curtain", "hang"];
  for (const s of ${SEEDS}) { const w = gen(s), n = {}; let mat3 = 0;
    for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === 3) mat3++;
    for (const q of w.props) { n[q.kind] = (n[q.kind] || 0) + 1;
      if (!KINDS.includes(q.kind)) bad.push([s, "kind", q.kind]);
      if (!(w.fieldAt(q.x, q.z) > 0)) bad.push([s, "in rock", q.kind, +w.fieldAt(q.x, q.z).toFixed(2)]);
      if (q.kind === "curtain" && !(q.h >= 0.6 && q.h <= 1)) bad.push([s, "curtain bottom", +q.h.toFixed(2)]);
      if (q.kind === "tall" && !(q.h >= 2.5 && q.h <= 4)) bad.push([s, "tall", +q.h.toFixed(2)]); }
    for (const o of w.nodes) { if (o.kind !== "glade" && o.kind !== "heart") continue;
      const near = (k) => w.props.filter((q) => q.kind === k && Math.hypot(q.x - o.x, q.z - o.z) < o.r).length;
      if (near("tall") < 3 || near("curtain") < 2) bad.push([s, "glade", o.id, near("tall"), near("curtain")]); }
    if (!w.props.length || !mat3) bad.push([s, "none", w.props.length, mat3]);
    got[s] = { ...n, mat3 }; }
  return { pass: bad.length === 0, got, bad: bad.slice(0, 8) };`),
  // Finding 3 of the final review: no curtain rings a wailcap; each spawn
  // stands 0.5 or more beyond every curtain's ring, over Groves 1 to 12
  step("no wailcap stands inside a root curtain", `${groves} const bad = []; let n = 0, least = 9;
  for (let s = 1; s <= 12; s++) { const w = gen(s), cur = w.props.filter((q) => q.kind === "curtain");
    for (const sp of w.spawns) { if (sp.type !== "wailcap") continue; n++;
      for (const q of cur) { const g = Math.hypot(sp.x - q.x, sp.z - q.z) - q.r; least = Math.min(least, g); if (g < 0.5 - 1e-9) bad.push([s, sp.node, +g.toFixed(2)]); } } }
  return { pass: n >= 50 && bad.length === 0, n, least, bad: bad.slice(0, 8) };`),
  // Ruling P1: a lurkcap spawn (Task 6) stands among caps. Glade 5's world
  // dressed again with a lurkcap added to its spawns
  step("the dressing puts caps round a lurkcap", `const w = DF.genGrove(5), n = w.nodes.find((o) => o.kind === "glade");
  const q = { type: "lurkcap", x: n.x + 3, z: n.z, yaw: 0, node: n.id }, d = DF.dressGrove({ ...w, spawns: [...w.spawns, q] }, () => {});
  const near = d.props.filter((o) => o.kind === "cap" && Math.hypot(o.x - q.x, o.z - q.z) < 2).length;
  const plain = DF.dressGrove(w, () => {}).props.filter((o) => o.kind === "cap" && Math.hypot(o.x - q.x, o.z - q.z) < 2).length;
  return { pass: near >= 2 && near > plain, near, plain };`),
  // A curtain between the camera and the player: the frame with the player
  // and the frame without it (moved 40 m off), with the rule on and off. The
  // camera, the lights and the see-through segment are pinned to those of
  // the frame with the player, so the two frames differ by the player alone.
  // diff is the share of the player's projected box whose pixels differ by
  // more than 24 in a channel.
  astep("a curtain between the camera and the player lets the player show", `${seeKit}
  DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; const w = G.world; for (const e of G.enemies) e.x += 500;
  const pick = findView(w, "curtain", (c, dx, dz) => ({ P: { x: c.x + dx * 2.5, z: c.z + dz * 2.5 }, E: { x: c.x - dx * 3, y: 3.2, z: c.z - dz * 3 } }));
  if (!pick) return { pass: false, why: "no curtain with a clear view" };
  const r = await see(pick); window.__pinned = { P: pick.P, E: pick.E };
  return { pass: r.diffOn > 0.3 && r.diffOff < 0.1 && r.seg, ...r, at: [Math.round(pick.c.x), Math.round(pick.c.z)] };`),
  // Review Focus 4: the camera inside a tall cap's head, 0.4 of its radius
  // from the middle and 0.25 m under its top, looking at the player 5.4 m off
  astep("the camera inside a prop is still see-through", `${seeKit}
  DF.newRun(5, "grove"); DF.show("play"); G.state = "play"; const w = G.world; for (const e of G.enemies) e.x += 500;
  const pick = findView(w, "tall", (c, dx, dz) => { const E = { x: c.x - dx * 0.4 * c.r, y: c.h - 0.25, z: c.z - dz * 0.4 * c.r }; return { P: { x: E.x + dx * 5.4, z: E.z + dz * 5.4 }, E }; });
  if (!pick) return { pass: false, why: "no tall cap with a clear view" };
  const r = await see(pick), inside = Math.hypot(pick.E.x - pick.c.x, pick.E.z - pick.c.z) < pick.c.r; window.__pinnedIn = { P: pick.P, E: pick.E };
  return { pass: r.diffOn > 0.3 && inside && r.seg, inside, ...r, at: [Math.round(pick.c.x), Math.round(pick.c.z)] };`),
  // Ruling R1: the program with the discard is used only by a world with props
  step("only a world with props draws with the see-through program", `const R = DF.R, got = {};
  DF.newRun(99); got.cave = R.seeing; DF.newRun(99, "cave", true); got.big = R.seeing; DF.newRun(5, "sewer"); got.sewer = R.seeing;
  DF.enterHub(); got.hall = R.seeing; DF.newRun(5, "grove"); got.grove = R.seeing; DF.newRun(99); got.back = R.seeing;
  return { pass: got.grove === true && !got.cave && !got.big && !got.sewer && !got.hall && got.back === false, ...got };`),
  step("every world says its sounds", `DF.newRun(99); const cave = G.world.sounds; DF.newRun(99, "cave", true); const big = G.world.sounds;
  const sewer = DF.genSewer(5).sounds, hall = DF.genHub().sounds, grove = DF.genGrove(5).sounds;
  const fns = typeof DF.SFX.creak === "function" && typeof DF.SFX.puff === "function";
  return { pass: grove === "grove" && cave === null && big === null && sewer === null && hall === null && fns, cave, big, sewer, hall, grove, fns };`),
  // with every rate in GROVE.sound raised to 5 a second for 4 s, each sound
  // is heard in the Grove and none in the cave
  step("the Grove creaks, drips and puffs and the cave does not", `const S = DF.SFX, n = { creak: 0, drip: 0, puff: 0 }, keep = {}, was = { ...DF.GROVE.sound };
  for (const k in n) { keep[k] = S[k]; S[k] = () => n[k]++; } for (const k in DF.GROVE.sound) DF.GROVE.sound[k] = 5;
  const run = (gid, seed) => { DF.newRun(seed, gid); DF.show("play"); G.state = "play"; G.player.hp = G.player.maxHp = 1e9; for (const e of G.enemies) e.x += 500; for (const k in n) n[k] = 0; DF.sim(4); return { ...n }; };
  let grove, cave; try { grove = run("grove", 5); cave = run("cave", 99); } finally { Object.assign(S, keep); Object.assign(DF.GROVE.sound, was); }
  return { pass: grove.creak > 0 && grove.drip > 0 && grove.puff > 0 && cave.creak + cave.drip + cave.puff === 0, grove, cave };`),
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
  // the views of the two see-through steps, their cameras pinned again, the
  // rule on: behind a curtain, and from inside a tall cap's head
  ...[["curtain", "__pinned", "grove_curtain"], ["tall cap", "__pinnedIn", "grove_inside"]].map(([what, key, shot]) => ({
    ...grove(`the ${what} view, for looking at`, `const q = window.${key}; if (!q) return { pass: false, why: "the ${what} step found no view" };
    const R = DF.R, R0 = window.__R0; Object.assign(R, R0); look(q.P.x, q.P.z, Math.atan2(q.P.x - q.E.x, q.P.z - q.E.z), 0.3);
    R.setCam = () => R0.setCam(q.E.x, q.E.y, q.E.z, q.P.x, 1.0, q.P.z, 1.08); return { pass: true };`), wait: 400, shot })),
  { ...grove("the heart glade, for looking at", `if (window.__R0) Object.assign(DF.R, window.__R0);
    // the heart's pack stays at its posts; everything else is moved off
    const h = w.heart, r = look(h.x, h.z - h.r * 0.75, 0, 0.3); for (const e of G.enemies) if (e.node === h.node) e.x -= 500;
    return { ...r, pack: G.enemies.filter((e) => e.node === h.node).map((e) => e.type) };`), wait: 400, shot: "grove_heart" },
];
