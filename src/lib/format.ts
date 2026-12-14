/** Local ISO date (YYYY-MM-DD) for today in the user's timezone. */
export function isoToday(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 10);
}

/** Human-readable date label from an ISO YYYY-MM-DD string. */
export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Extract 4-digit release year or fallback. */
export function releaseYear(date: string | null | undefined, fallback = ""): string {
  return date ? date.slice(0, 4) : fallback;
}

/** Format runtime minutes as "2h 15m" or "48m". */
export function runtimeLabel(minutes: number | null | undefined): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
