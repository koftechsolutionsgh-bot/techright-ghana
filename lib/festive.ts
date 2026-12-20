/**
 * The festive look. It switches itself on and off by the date in Ghana (UTC, no daylight saving), so nobody has to
 * remember: Christmas from 1 to 31 December, New Year from 1 to 6 January.
 * FESTIVE_MODE on the server overrides the dates: "off" hides it, "christmas" or "newyear" forces that look.
 */
export type Season = "christmas" | "newyear";

export interface Festive {
  season: Season;
  /** The New Year being welcomed, e.g. 2027 for December 2026 and January 2027. */
  year: number;
  /** Whole days until Christmas Day (christmas) or New Year's Day (newyear); 0 or less once it has come. */
  days: number;
  /** Whole days until New Year's Day; 0 or less once it has come. After Christmas Day the Christmas banner counts these down. */
  nyDays: number;
}

const DAY = 86_400_000;

export function festiveNow(now = new Date(), mode = process.env.FESTIVE_MODE?.trim().toLowerCase()): Festive | null {
  if (mode === "off") return null;
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), d = now.getUTCDate();
  const today = Date.UTC(y, m, d);
  const byDate: Season | null = m === 11 ? "christmas" : m === 0 && d <= 6 ? "newyear" : null;
  const season: Season | null = mode === "christmas" || mode === "newyear" ? mode : byDate;
  if (!season) return null;
  // In January the New Year has already come; any other month looks ahead to the coming one.
  const year = m === 0 && d <= 6 ? y : y + 1;
  const xmas = Date.UTC(m === 0 && d <= 6 ? y - 1 : y, 11, 25);
  const nyDays = Math.round((Date.UTC(year, 0, 1) - today) / DAY);
  const days = season === "christmas" ? Math.round((xmas - today) / DAY) : nyDays;
  return { season, year, days, nyDays };
}
