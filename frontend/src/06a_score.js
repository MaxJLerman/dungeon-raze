// ---------- score and combo ----------
// The rules of a run's score and combo, and G.run, the state they keep.
// hitEnemy, kill and hurtPlayer call in here (docs/notes/score.md). Part of
// the co-op host copy, which scores nothing: every function that changes
// G.run does nothing on the host.
// Every number is a first guess. pts: points per point of health a hit
// takes; kill and boss: a kill's bonus as a share of the enemy's full health;
// drain: seconds a full meter lasts in a fight; near: how far off an aware
// enemy keeps the meter draining.
const SCORE = { pts: 10, kill: 0.5, boss: 1, drain: 5, near: 30 };
// How many attacks back a combo hit remembers, so the late shot of a volley
// that a swing came between still counts as the volley
const SCORE_KEYS = 8;
// A run's score and combo. best and long: the highest tier and the longest
// combo, kept as they happen; paid: health paid for, by spawn slot; bonus:
// the slots whose kill bonus is paid; atk: the keys of the last attacks
// counted (SCORE_KEYS of them);
// fx and fxN: the last thing the HUD should show ("up", "down", "break") and
// a counter bumped with each; mate: the other player's, in co-op.
// What the run's record needs: gate, the gate's id, and rank, its rank
// (newRun sets both, null in the hall), and coop, whether it was played in
// co-op; kills, by enemy type; landed, the distinct attacks that hit an
// enemy (landK holds the keys of the last SCORE_KEYS of them, as atk does
// the combo's); dealt and taken, the health taken off enemies and lost by
// the player, unrounded; parry, dodge (perfect dodges) and deaths; boss,
// { type, secs, taken, deaths, tier } of the fight, null until it starts
// (scoreBoss); saved, whether the record is written; late, a co-op page that
// was not in the run when the boss died (it joined with the boss already
// dead, or sat on the room screen as it died), which did not clear the run
// and so is not recorded.
function runFresh() {
  return {
    score: 0,
    hits: 0,
    tier: 0,
    meter: 0,
    best: 0,
    long: 0,
    broke: 0,
    paid: {},
    bonus: {},
    atk: [],
    fx: null,
    fxN: 0,
    mate: null,
    gate: null,
    rank: null,
    coop: false,
    kills: {},
    landed: 0,
    landK: [],
    dealt: 0,
    taken: 0,
    parry: 0,
    dodge: 0,
    deaths: 0,
    boss: null,
    saved: false,
    late: false,
  };
}
// The number of moves in a class's light chain
function chainLen(cls) {
  const seen = new Set();
  for (let id = cls.chain; id && !seen.has(id); id = MOVES[id].next) seen.add(id);
  return seen.size;
}
// The combo hits tier k (a multiplier of 2 ** k) needs, for a chain of n
function tierNeed(n, k) {
  return n * (2 ** k - 1);
}
// Remembers key among the last SCORE_KEYS in list; false when it is there
function scoreKey(list, key) {
  if (list.includes(key)) return false;
  list.push(key);
  if (list.length > SCORE_KEYS) list.shift();
  return true;
}
// The boss fight's record while it is on (the player in the boss's chamber
// with the boss alive), made the first time it is; else null. Its type is
// that of the world's boss spawn.
function scoreBoss() {
  if ((NET && NET.host) || !G.inBoss || G.bossDead) return null;
  const r = G.run;
  if (!r.boss) {
    const s = G.world.spawns.find((o) => EDEF[o.type] && EDEF[o.type].boss);
    r.boss = { type: s ? s.type : null, secs: 0, taken: 0, deaths: 0, tier: r.tier };
  }
  return r.boss;
}
// An enemy the world's spawn list placed, and so one that can pay
function scorePays(e) {
  return e.slot !== undefined && !e.born && !e.fromFall;
}
// Every hit hitEnemy accepts. taken: the health it removed. It pays that
// health, up to what the enemy has left to pay, at the tier in force, then
// counts as a combo hit once per attack, then fills the meter. Every one,
// paying or not, adds to dealt, and to landed once per attack. A hit by
// anything but the player (o.foe) or damage over time (o.dot) scores and
// counts nothing, and nor does a kill it makes (scoreKill) but in kills.
function scoreHit(e, taken, o) {
  if ((NET && NET.host) || e.def.dummy) return;
  if (o.foe || o.dot) {
    e.foeT = G.t;
    return;
  }
  // the Healer's guardian keeps a combo alive and never grows it: no points,
  // no combo hit, nothing landed or dealt, and its kill pays no bonus
  if (o.ward) {
    e.foeT = G.t;
    if (G.run.hits > 0 || G.run.tier > 0) G.run.meter = 1;
    return;
  }
  const r = G.run,
    key = o.atk !== undefined ? "a" + o.atk : "t" + G.t;
  r.dealt += taken;
  if (scoreKey(r.landK, key)) r.landed++;
  if (scorePays(e)) {
    const was = r.paid[e.slot] || 0,
      amt = Math.max(0, Math.min(taken, e.def.hp - was));
    r.score += Math.round(amt * SCORE.pts * 2 ** r.tier);
    r.paid[e.slot] = was + amt;
    // the tier this hit paid at, for its kill bonus, however late the kill
    e.payK = r.tier;
    if ((was < e.def.hp || e.def.boss) && scoreKey(r.atk, key)) {
      r.hits++;
      r.long = Math.max(r.long, r.hits);
      if (r.hits >= tierNeed(chainLen(G.player.cls), r.tier + 1)) {
        r.tier++;
        r.best = Math.max(r.best, r.tier);
        const b = scoreBoss();
        if (b) b.tier = Math.max(b.tier, r.tier);
        r.fx = "up";
        r.fxN++;
        say(
          "COMBO ×" + 2 ** r.tier,
          r.tier === 1 ? "good" : r.tier === 2 ? "crit" : "hot",
        );
        SFX.tierUp(r.tier);
      }
    }
  }
  r.meter = 1;
}
// A kill's bonus, once per spawn slot, at the tier the player's last hit on
// it was paid at (e.payK), else at the tier in force: a co-op kill event
// that comes later pays at its blow's tier. None for a kill by a foe's hit
// or damage over time, which came in this step, nor for the Healer's
// guardian's (e.wardKill: in co-op the host's kill event says so, however
// late it comes). Every kill but the dummy's
// is counted in kills once (e.tallied), whoever made it: kill calls this
// solo, and a co-op page's coopApply where the host's event names this
// player, the same kill told twice included.
function scoreKill(e) {
  if ((NET && NET.host) || e.def.dummy) return;
  const r = G.run;
  if (!e.tallied) {
    e.tallied = true;
    r.kills[e.type] = (r.kills[e.type] || 0) + 1;
  }
  if (!scorePays(e) || e.wardKill || e.foeT === G.t || r.bonus[e.slot]) return;
  r.bonus[e.slot] = true;
  const k = e.payK !== undefined ? e.payK : r.tier;
  r.score += Math.round(
    e.def.hp * (e.def.boss ? SCORE.boss : SCORE.kill) * SCORE.pts * 2 ** k,
  );
}
// hurtPlayer took amount of health; a blocked hit's chip keeps the combo
function scoreHurt(amount, blocked) {
  if (NET && NET.host) return;
  G.run.taken += amount;
  const b = scoreBoss();
  if (b) b.taken += amount;
  if (!blocked && amount > 0) scoreBreak();
}
// The whole combo is lost; the score stays
function scoreBreak() {
  if (NET && NET.host) return;
  const r = G.run;
  if (r.hits > 0 || r.tier > 0) {
    r.broke++;
    r.fx = "break";
    r.fxN++;
    say("COMBO BROKEN", "bad");
    SFX.comboBreak();
  }
  r.hits = 0;
  r.tier = 0;
  r.meter = 0;
  r.atk = [];
  r.landK = [];
}
// True while an enemy that could be hit is hunting the player close by
function scoreFighting() {
  if (NET && NET.host) return false;
  const p = G.player;
  return G.enemies.some(
    (e) =>
      !e.dead &&
      e.aware &&
      !e.def.dummy &&
      !e.hidden &&
      !e.safe &&
      !e.aloft &&
      e.state !== "fall" &&
      Math.hypot(e.x - p.x, e.z - p.z) <= SCORE.near,
  );
}
// The meter drains in a fight; empty, it drops one tier and fills again.
// best and long are raised by scoreHit as they happen and never lowered.
function scoreUpdate(dt) {
  if (NET && NET.host) return;
  const r = G.run,
    p = G.player;
  if (r.hits > 0 && scoreFighting()) {
    r.meter -= dt / SCORE.drain;
    if (r.meter <= 0) {
      if (r.tier > 0) {
        r.tier--;
        r.hits = tierNeed(chainLen(p.cls), r.tier);
        r.meter = r.hits > 0 ? 1 : 0;
        r.fx = "down";
        r.fxN++;
      } else {
        r.hits = 0;
        r.meter = 0;
      }
    }
  }
  // the boss fight's clock, and the highest tier held in it
  const b = scoreBoss();
  if (b) {
    b.secs += dt;
    b.tier = Math.max(b.tier, r.tier);
  }
  p.score = r.score;
  p.tier = r.tier;
  // in co-op, the other player's as its page last sent them (kept when it
  // leaves), for the HUD and for G.lastRun
  const m = NET && NET.mates && NET.mates[0];
  if (m) r.mate = { cls: m.clsId, score: m.score || 0, tier: m.tier || 0 };
}
