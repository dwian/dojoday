/**
 * Calendar days as "YYYY-MM-DD", used for rituals and recurring quests.
 * A ritual day starts at 3 a.m. local time, so a late-night execution still counts for the
 * previous day. Day arithmetic uses UTC dates so daylight saving time cannot shift results.
 */

export type Day = string;

/** Local hour at which a new ritual day starts. */
const DAY_BOUNDARY_HOUR = 3;

const MS_PER_DAY = 86_400_000;

function pad(n: number, len = 2): string {
  return String(n).padStart(len, "0");
}

/** Ritual day of a point in time (local time); before 3 a.m. it is the previous day. */
export function ritualDay(date: Date, boundaryHour = DAY_BOUNDARY_HOUR): Day {
  const shifted = new Date(date.getTime());
  shifted.setHours(shifted.getHours() - boundaryHour);
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}

function toUtc(day: Day): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): Day {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function isDay(v: unknown): v is Day {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && fromUtc(toUtc(v)) === v;
}

/** Days from `a` to `b` (negative if `b` is before `a`). */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((toUtc(b) - toUtc(a)) / MS_PER_DAY);
}

export function addDays(day: Day, n: number): Day {
  return fromUtc(toUtc(day) + n * MS_PER_DAY);
}

export function lastOfMonth(day: Day): Day {
  const [y, m] = day.split("-").map(Number);
  return fromUtc(Date.UTC(y, m, 0));
}

/** Same day `n` months later; if that month is shorter, its last day (Jan 31 → Feb 28/29). */
export function addMonths(day: Day, n: number): Day {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d, lastDay)));
}

/** Monday of the week containing `day`. */
export function startOfWeek(day: Day): Day {
  const weekday = (new Date(toUtc(day)).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(day, -weekday);
}

export function startOfMonth(day: Day): Day {
  return `${day.slice(0, 8)}01`;
}

export function startOfYear(day: Day): Day {
  return `${day.slice(0, 5)}01-01`;
}
