/**
 * Due and scheduled dates of quests (docs/de/Funktionen/Faelligkeit-und-Planung.md).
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

/** Local time of a date with time. */
function moment(day: Day, time: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

/**
 * `now` is the current time, `today` the current ritual day. Without a time the quest is overdue
 * once the day is over, with a time once that moment has passed.
 */
export function isOverdue(due: DateTimeValue, now: Date, today: Day): boolean {
  const p = parseDateTime(due);
  if (!p) return false;
  if (!p.time) return today > p.day;
  return now.getTime() > moment(p.day, p.time).getTime();
}

/** Scheduled for a later day, or for a time today that has not come yet. */
export function isScheduledAhead(scheduled: DateTimeValue, now: Date, today: Day): boolean {
  const p = parseDateTime(scheduled);
  if (!p || p.day < today) return false;
  if (p.day > today) return true;
  return p.time !== null && now.getTime() < moment(p.day, p.time).getTime();
}

/**
 * Due before scheduled: a due day before the scheduled day, or on the same day a due time before
 * the scheduled time. A date without time counts as the whole day.
 */
export function dueBeforeScheduled(due: DateTimeValue, scheduled: DateTimeValue): boolean {
  const d = parseDateTime(due);
  const s = parseDateTime(scheduled);
  if (!d || !s) return false;
  if (d.day !== s.day) return d.day < s.day;
  return d.time !== null && s.time !== null && d.time < s.time;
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
