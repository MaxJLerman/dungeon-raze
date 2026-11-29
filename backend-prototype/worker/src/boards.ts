// ISO-8601 week key, UTC. Thursday rule: the week belongs to the year of its Thursday.
export function isoWeekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = t.getUTCDay() || 7;             // Mon=1..Sun=7
  t.setUTCDate(t.getUTCDate() + 4 - dow);     // move to this week's Thursday
  const isoYear = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(isoYear, 0, 1)) / 86400000 + 1) / 7);
  return `w:${isoYear}-W${String(week).padStart(2, "0")}`;
}
export function boardKeys(d: Date): string[] {
  return [isoWeekKey(d), `y:${d.getUTCFullYear()}`, "all"];
}
