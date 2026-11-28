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
// A run's score and combo. paid: health paid for, by spawn slot; bonus: the
// slots whose kill bonus is paid; atk: the key of the last attack counted;
// fx and fxN: the last thing the HUD should show ("up", "down", "break") and
// a counter bumped with each; mate: the other player's, in co-op.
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
    atk: null,
    fx: null,
    fxN: 0,
    mate: null,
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
// An enemy the world's spawn list placed, and so one that can pay
function scorePays(e) {
  return e.slot !== undefined && !e.born && !e.fromFall;
}
// Every hit hitEnemy accepts. taken: the health it removed. It pays that
// health, up to what the enemy has left to pay, at the tier in force, then
// counts as a combo hit once per attack, then fills the meter. A hit by
// anything but the player (o.foe) scores nothing, and nor does a kill it
// makes (scoreKill).
function scoreHit(e, taken, o) {
  if ((NET && NET.host) || e.def.dummy || o.dot) return;
  if (o.foe) {
    e.foeT = G.t;
    return;
  }
  const r = G.run;
  if (scorePays(e)) {
    const was = r.paid[e.slot] || 0,
      amt = Math.max(0, Math.min(taken, e.def.hp - was));
    r.score += Math.round(amt * SCORE.pts * 2 ** r.tier);
    r.paid[e.slot] = was + amt;
    // the tier this hit paid at, for a kill bonus in the same step
    e.payK = r.tier;
    e.payT = G.t;
    const key = o.atk !== undefined ? "a" + o.atk : "t" + G.t;
    if ((was < e.def.hp || e.def.boss) && key !== r.atk) {
      r.atk = key;
      r.hits++;
      if (r.hits >= tierNeed(chainLen(G.player.cls), r.tier + 1)) {
        r.tier++;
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
// A kill's bonus, once per spawn slot, at the tier the killing hit paid at
// when it came in this step, else at the tier in force. None for a kill by
// a foe's hit, which came in this step too.
function scoreKill(e) {
  if ((NET && NET.host) || e.def.dummy || !scorePays(e) || e.foeT === G.t)
    return;
  const r = G.run;
  if (r.bonus[e.slot]) return;
  r.bonus[e.slot] = true;
  const k = e.payT === G.t ? e.payK : r.tier;
  r.score += Math.round(
    e.def.hp * (e.def.boss ? SCORE.boss : SCORE.kill) * SCORE.pts * 2 ** k,
  );
}
// hurtPlayer took amount of health; a blocked hit's chip keeps the combo
function scoreHurt(amount, blocked) {
  if (NET && NET.host) return;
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
  r.atk = null;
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
// The meter drains in a fight; empty, it drops one tier and fills again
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
  r.best = Math.max(r.best, r.tier);
  r.long = Math.max(r.long, r.hits);
  p.score = r.score;
  p.tier = r.tier;
  // in co-op, the other player's as its page last sent them (kept when it
  // leaves), for the HUD and for G.lastRun
  const m = NET && NET.mates && NET.mates[0];
  if (m) r.mate = { cls: m.clsId, score: m.score || 0, tier: m.tier || 0 };
}
