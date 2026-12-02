// Rigged figures (docs/notes/characters.md). The `figures` setting is all this
// file holds so far: later tasks of the character pipeline add to it. Page code
// only, not part of the host copy (it sorts after 06).

// What the setting is when nothing is chosen: rigged figures for a dev build
// (the dev menu is there, `DEV` is set), block figures for everyone else.
function figsDefault(dev) {
  return dev ? "rigged" : "blocks";
}
// Whether figures are drawn rigged. The one place core reads `DEV` for this.
function figsOn() {
  return (OPT.figs || figsDefault(DEV)) === "rigged";
}
// An address holding figs=rigged or figs=blocks chooses the setting and saves
// it. Any other value, or none, leaves it as it is.
function figsFromUrl(search) {
  let v = null;
  try {
    v = new URLSearchParams(search || "").get("figs");
  } catch (e) {
    /* an address that will not parse chooses nothing */
  }
  if (v === "rigged" || v === "blocks") {
    OPT.figs = v;
    saveOpt();
  }
}
