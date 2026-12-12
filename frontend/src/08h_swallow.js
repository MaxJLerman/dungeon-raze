// ---------- the swallow's ring ----------
// While the Pale Mother holds the player inside her (her swallow, 06h_mother.js)
// the view closes to a dim, veined ring round the player's figure: #swallow, a
// layer over the game and the blots and under the HUD and the controls, drawn
// wholly by its CSS (frontend/index.tpl.html), its middle clear. It is hidden whenever
// the player is not held by a mother within MOTHER.r + 1 of her, so no page
// pays for it unused. Not in the co-op host copy: it touches the DOM.
const swallowEl = $("swallow");
function drawSwallow() {
  const p = G.player,
    by = p && p.hold && p.hold.by,
    on = !!by && by.type === "mother" && Math.hypot(p.x - by.x, p.z - by.z) <= MOTHER.r + 1;
  if (swallowEl.hidden === on) swallowEl.hidden = !on;
}
