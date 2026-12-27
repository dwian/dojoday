/**
 * Due and scheduled dates of quests (docs/Funktionen/Faelligkeit-und-Planung.md).
 * Values are local time without time zone: "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM".
 * A due date without time lasts until the end of that (ritual) day, with time until that moment.
 */

import { daysBetween, isDay, type Day } from "./days";

/** Date with optional time. */
export type DateTimeValue = string;

export interface DateTimeParts {
  day: Day;
  /** "HH:MM" or null */
  time: string | null;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseDateTime(v: unknown): DateTimeParts | null {
  if (typeof v !== "string") return null;
  const [day, time, ...rest] = v.split("T");
  if (rest.length > 0 || !isDay(day)) return null;
  if (time === undefined) return { day, time: null };
  return TIME.test(time) ? { day, time } : null;
}

export function isDateTimeValue(v: unknown): v is DateTimeValue {
  return parseDateTime(v) !== null;
}

export function formatDateTime(day: Day, time: string | null): DateTimeValue {
  return time ? `${day}T${time}` : day;
}

/**
 * `now` is the current time, `today` the current ritual day. Without a time the quest is overdue
 * once the day is over, with a time once that moment has passed.
 */
export function isOverdue(due: DateTimeValue, now: Date, today: Day): boolean {
  const p = parseDateTime(due);
  if (!p) return false;
  if (!p.time) return today > p.day;
  const [y, m, d] = p.day.split("-").map(Number);
  const [hh, mm] = p.time.split(":").map(Number);
  return now.getTime() > new Date(y, m - 1, d, hh, mm).getTime();
}

/** True if the scheduled day is after today. */
export function isScheduledLater(scheduled: DateTimeValue, today: Day): boolean {
  const p = parseDateTime(scheduled);
  return p !== null && p.day > today;
}

/**
 * Sort key for due dates: earliest first; on the same day, timed entries before "end of day";
 * entries without due date last.
 */
export function dueSortKey(due: DateTimeValue | null): string {
  const p = due ? parseDateTime(due) : null;
  if (!p) return "~"; // sorts after all digits
  return `${p.day} ${p.time ?? "99:99"}`;
}

/** "today", "tomorrow", or null (then the date is shown). */
export function relativeDay(day: Day, today: Day): "today" | "tomorrow" | null {
  const diff = daysBetween(today, day);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  return null;
}
