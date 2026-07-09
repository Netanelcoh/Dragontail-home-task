// Single source of truth for "a day" across the API. Uses UTC consistently so
// the boot check and the forecast generator never disagree at the day boundary.

/** Format a Date as a UTC YYYY-MM-DD string. */
export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** UTC "today" (YYYY-MM-DD). */
export function todayISO(): string {
  return toISODate(new Date());
}

/** Add `days` (may be negative) to today, in UTC, and return YYYY-MM-DD. */
export function addDaysISO(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return toISODate(d);
}

/** UTC "tomorrow" (YYYY-MM-DD). */
export function tomorrowISO(): string {
  return addDaysISO(1);
}
