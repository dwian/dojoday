/**
 * Mapping between quests and calendar entries (VEVENT), docs/de/Funktionen/Kalender.md.
 * One entry per quest with a date (JDIs have none):
 * - scheduled and due: from the scheduled to the due date,
 * - only one of them: on that date,
 * - without time all-day; a single date with time lasts 30 minutes,
 * - if only one of the two dates has a time, the other starts at 00:00 or ends at 23:59
 *   (iCalendar requires the same value type for start and end),
 * - completed quests get "✓ " in front of the title.
 *
 * Times are written without time zone ("floating"), i.e. local time. When reading, times with
 * a time zone are converted to local time.
 */

import ICAL from "ical.js";
import { addDays, type Day } from "../domain/days";
import type { Quest } from "../domain/quests";
import type { RecurrenceUnit } from "../domain/events";
import { calendarDue, isMonthEnd, occurrenceNumber, type RecurringTemplate } from "../domain/recurring";
import { formatDateTime, parseDateTime } from "../domain/schedule";

const DONE_PREFIX = "✓ ";
const SINGLE_MINUTES = 30;

/** Which quest fields an entry represents */
type Fields = "both" | "due" | "scheduled";

/** Wanted state of a calendar entry */
export interface CalendarEntry {
  questId: string;
  /** Title without check mark */
  title: string;
  done: boolean;
  fields: Fields;
  allDay: boolean;
  /** All-day: first day; otherwise start "YYYY-MM-DDTHH:MM" (local time) */
  start: string;
  /** All-day: last day (inclusive); otherwise end "YYYY-MM-DDTHH:MM" */
  end: string;
  /** Original quest values, so changes without time can be mapped back correctly */
  dueHasTime: boolean;
  scheduledHasTime: boolean;
}

/** Name of the entry in the calendar: `dojoday-<id>.ics` (letters, digits, `-`, `_` only). */
export function itemName(questId: string): string {
  return `dojoday-${questId.replace(/[^A-Za-z0-9-]/g, "_")}.ics`;
}

function uidOf(questId: string): string {
  return `dojoday-${questId}@de.drya.dojoday`;
}

function addMinutes(dt: string, minutes: number): string {
  const [day, time] = dt.split("T");
  const [y, m, d] = day.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return localString(new Date(y, m - 1, d, h, mi + minutes));
}

/** Local time as "YYYY-MM-DDTHH:MM" */
function localString(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

/** Wanted entry of a quest; null if it has no date. */
export function entryFor(q: Quest): CalendarEntry | null {
  const due = parseDateTime(q.due);
  const sched = parseDateTime(q.scheduled);
  const base = {
    questId: q.id,
    title: q.title,
    done: q.completedAt !== null,
    dueHasTime: !!due?.time,
    scheduledHasTime: !!sched?.time,
  };
  // Both dates, unless the end is before the start
  if (due && sched && sched.day <= due.day) {
    if (!due.time && !sched.time) {
      return { ...base, fields: "both", allDay: true, start: sched.day, end: due.day };
    }
    const start = `${sched.day}T${sched.time ?? "00:00"}`;
    const end = `${due.day}T${due.time ?? "23:59"}`;
    if (end > start) return { ...base, fields: "both", allDay: false, start, end };
  }
  const single = due ?? sched;
  if (!single) return null;
  const fields: Fields = due ? "due" : "scheduled";
  if (!single.time) return { ...base, fields, allDay: true, start: single.day, end: single.day };
  const start = `${single.day}T${single.time}`;
  return { ...base, fields, allDay: false, start, end: addMinutes(start, SINGLE_MINUTES) };
}

/** Comparison value: when it changes, the entry has to be written again. */
export function fingerprint(e: CalendarEntry): string {
  return JSON.stringify([e.title, e.done, e.allDay, e.start, e.end]);
}

function timeOf(value: string, isDate: boolean): ICAL.Time {
  const [day, time] = value.split("T");
  const [year, month, d] = day.split("-").map(Number);
  if (isDate) return ICAL.Time.fromData({ year, month, day: d, isDate: true });
  const [hour, minute] = time.split(":").map(Number);
  return ICAL.Time.fromData({ year, month, day: d, hour, minute, second: 0, isDate: false });
}

/** iCalendar text of an entry; `now` sets DTSTAMP. */
export function buildIcs(e: CalendarEntry, now: Date): string {
  const cal = new ICAL.Component(["vcalendar", [], []]);
  cal.updatePropertyWithValue("prodid", "-//DojoDay//DojoDay//DE");
  cal.updatePropertyWithValue("version", "2.0");
  const ev = new ICAL.Component("vevent");
  ev.updatePropertyWithValue("uid", uidOf(e.questId));
  ev.updatePropertyWithValue("dtstamp", ICAL.Time.fromJSDate(now, true));
  ev.updatePropertyWithValue("summary", (e.done ? DONE_PREFIX : "") + e.title);
  ev.updatePropertyWithValue("dtstart", timeOf(e.start, e.allDay));
  // All-day: DTEND is the day after the last day (RFC 5545, 3.6.1)
  ev.updatePropertyWithValue("dtend", e.allDay ? timeOf(addDays(e.end, 1), true) : timeOf(e.end, false));
  ev.updatePropertyWithValue("x-dojoday-quest", e.questId);
  cal.addSubcomponent(ev);
  return cal.toString();
}

/** Parsed entry, times in local time */
export interface ParsedEntry {
  questId: string | null;
  /** Title without check mark */
  title: string;
  cancelled: boolean;
  allDay: boolean;
  start: string;
  end: string;
}

/** Offset of a time zone from UTC in minutes at a given instant (via Intl). */
function zoneOffset(instant: number, tzid: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tzid,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const v = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second"));
  return (asUtc - instant) / 60_000;
}

/** Wall time in a time zone known to the system → instant; null if the zone is unknown. */
function zonedToInstant(t: ICAL.Time, tzid: string): number | null {
  try {
    const wall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
    let instant = wall - zoneOffset(wall, tzid) * 60_000;
      // Second pass for times close to a DST change
    instant = wall - zoneOffset(instant, tzid) * 60_000;
    return instant;
  } catch {
    return null;
  }
}

/** Time of a DTSTART/DTEND property as local time text. */
function localValue(prop: ICAL.Property | null, t: ICAL.Time): string {
  const p = (n: number) => String(n).padStart(2, "0");
  if (t.isDate) return `${t.year}-${p(t.month)}-${p(t.day)}`;
  const tzid = prop?.getParameter("tzid");
  const tz = typeof tzid === "string" ? tzid : null;
  // Time zone without embedded definition: convert using the system's time zone data
  if (tz && !ICAL.TimezoneService.has(tz)) {
    const instant = zonedToInstant(t, tz);
    if (instant !== null) return localString(new Date(instant));
  }
  if (t.zone && t.zone.tzid !== "floating") return localString(t.toJSDate());
  return `${t.year}-${p(t.month)}-${p(t.day)}T${p(t.hour)}:${p(t.minute)}`;
}

/** null if the text contains no event. */
export function parseIcs(text: string): ParsedEntry | null {
  let cal: ICAL.Component;
  try {
    cal = new ICAL.Component(ICAL.parse(text));
  } catch {
    return null;
  }
  for (const tz of cal.getAllSubcomponents("vtimezone")) {
    try {
      ICAL.TimezoneService.register(tz);
    } catch {
      // Invalid time zone data: convert via Intl instead (see localValue)
    }
  }
  const vevent = cal.getFirstSubcomponent("vevent");
  if (!vevent) return null;
  const ev = new ICAL.Event(vevent);
  if (!ev.startDate) return null;
  const startProp = vevent.getFirstProperty("dtstart");
  const endProp = vevent.getFirstProperty("dtend");
  const allDay = ev.startDate.isDate;
  const start = localValue(startProp, ev.startDate);
  let end: string;
  if (allDay) {
    // DTEND is exclusive; without DTEND one day applies
    const endDay = ev.endDate && ev.endDate.isDate ? localValue(endProp, ev.endDate) : null;
    end = endDay && endDay > start ? addDays(endDay, -1) : start;
  } else {
    end = ev.endDate ? localValue(endProp, ev.endDate) : start;
  }
  const summary = (ev.summary ?? "").trim();
  const questProp = vevent.getFirstPropertyValue("x-dojoday-quest");
  const status = vevent.getFirstPropertyValue("status");
  return {
    questId: typeof questProp === "string" ? questProp : null,
    title: summary.startsWith(DONE_PREFIX) ? summary.slice(DONE_PREFIX.length).trim() : summary,
    cancelled: typeof status === "string" && status.toUpperCase() === "CANCELLED",
    allDay,
    start,
    end,
  };
}

/** Changes to a quest derived from an entry edited in the calendar */
export interface QuestChanges {
  title?: string;
  due?: string | null;
  scheduled?: string | null;
}

/**
 * Compares the parsed entry with the last written one (`before`) and returns the changes to
 * apply to the quest. A cancelled entry removes the dates.
 */
export function changesFromCalendar(parsed: ParsedEntry, before: CalendarEntry): QuestChanges {
  if (parsed.cancelled) return { due: null, scheduled: null };
  const changes: QuestChanges = {};
  if (parsed.title && parsed.title !== before.title) changes.title = parsed.title;
  if (parsed.allDay === before.allDay && parsed.start === before.start && parsed.end === before.end) return changes;

  const dayOf = (v: string) => v.slice(0, 10) as Day;
  const timeOf = (v: string) => (v.length > 10 ? v.slice(11, 16) : null);

  if (parsed.allDay) {
    const s = dayOf(parsed.start);
    const e = dayOf(parsed.end);
    if (before.fields === "both" || e > s) {
      changes.scheduled = s;
      changes.due = e;
    } else {
      changes[before.fields] = s;
    }
    return changes;
  }
  // With time: 00:00 and 23:59 mean "no time" if the quest had none before
  const startValue = (hadTime: boolean) =>
    !hadTime && timeOf(parsed.start) === "00:00" ? dayOf(parsed.start) : formatDateTime(dayOf(parsed.start), timeOf(parsed.start));
  if (before.fields === "both") {
    changes.scheduled = startValue(before.scheduledHasTime);
    changes.due =
      !before.dueHasTime && timeOf(parsed.end) === "23:59"
        ? dayOf(parsed.end)
        : formatDateTime(dayOf(parsed.end), timeOf(parsed.end));
  } else {
    changes[before.fields] = formatDateTime(dayOf(parsed.start), timeOf(parsed.start));
  }
  return changes;
}

// ── Series of recurring quests ────────────────────────────────────────────────

/**
 * Maximum number of dates of a series shown in the calendar (including the current
 * occurrence, which appears as its own entry).
 */
const SERIES_MAX: Record<RecurrenceUnit, number> = { day: 90, week: 52, month: 24, year: 5 };

/**
 * Series entry for the future occurrences of a template (calendar anchor only). It starts after
 * the newest occurrence, which appears as the regular entry of its quest.
 */
export interface SeriesEntry {
  templateId: string;
  title: string;
  allDay: boolean;
  /** Number of the first occurrence in the series */
  firstIndex: number;
  /** Date of the first occurrence (day or "YYYY-MM-DDTHH:MM") */
  start: string;
  /** RRULE without "RRULE:" */
  rrule: string;
  count: number;
  /** Skipped dates within the series (same form as `start`) */
  exdates: string[];
}

export function seriesName(templateId: string): string {
  return `dojoday-series-${templateId.replace(/[^A-Za-z0-9-]/g, "_")}.ics`;
}

const FREQ: Record<RecurrenceUnit, string> = { day: "DAILY", week: "WEEKLY", month: "MONTHLY", year: "YEARLY" };

/** Date of occurrence k in the form of the series start */
function occurrenceValue(t: RecurringTemplate, k: number): string {
  const p = parseDateTime(calendarDue(t, k))!;
  return p.time ? `${p.day}T${p.time}` : p.day;
}

export function seriesEntryFor(t: RecurringTemplate, quests: ReadonlyMap<string, Quest>): SeriesEntry | null {
  if (t.ended || t.anchor !== "calendar") return null;
  const count = SERIES_MAX[t.unit] - 1;
  if (count < 1) return null;
  let base = t.floor;
  for (const q of quests.values()) {
    if (q.template !== t.id) continue;
    const k = occurrenceNumber(q.id, t);
    if (k !== null && k > base) base = k;
  }
  const firstIndex = base + 1;
  const start = occurrenceValue(t, firstIndex);
  // Rules skip months without the start day. Monthly from the 29th therefore means "last day of
  // the month" (BYMONTHDAY=-1, as DojoDay computes it); yearly on Feb 29 the last day of February.
  const startDay = parseDateTime(t.start)!.day;
  let rrule = `FREQ=${FREQ[t.unit]};INTERVAL=${t.every};COUNT=${count}`;
  if (isMonthEnd(t)) rrule += ";BYMONTHDAY=-1";
  else if (t.unit === "year" && startDay.slice(5) === "02-29") rrule += ";BYMONTH=2;BYMONTHDAY=-1";
  const exdates = t.skipped
    .filter((k) => k >= firstIndex && k < firstIndex + count)
    .sort((a, b) => a - b)
    .map((k) => occurrenceValue(t, k));
  return { templateId: t.id, title: t.title, allDay: start.length === 10, firstIndex, start, rrule, count, exdates };
}

export function seriesFingerprint(e: SeriesEntry): string {
  return JSON.stringify([e.title, e.start, e.rrule, e.exdates]);
}

export function buildSeriesIcs(e: SeriesEntry, now: Date): string {
  const cal = new ICAL.Component(["vcalendar", [], []]);
  cal.updatePropertyWithValue("prodid", "-//DojoDay//DojoDay//DE");
  cal.updatePropertyWithValue("version", "2.0");
  const ev = new ICAL.Component("vevent");
  ev.updatePropertyWithValue("uid", `dojoday-series-${e.templateId}@de.drya.dojoday`);
  ev.updatePropertyWithValue("dtstamp", ICAL.Time.fromJSDate(now, true));
  ev.updatePropertyWithValue("summary", e.title);
  ev.updatePropertyWithValue("dtstart", timeOf(e.start, e.allDay));
  ev.updatePropertyWithValue(
    "dtend",
    e.allDay ? timeOf(addDays(e.start as Day, 1), true) : timeOf(addMinutes(e.start, SINGLE_MINUTES), false),
  );
  ev.updatePropertyWithValue("rrule", ICAL.Recur.fromString(e.rrule));
  for (const x of e.exdates) ev.addPropertyWithValue("exdate", timeOf(x, e.allDay));
  ev.updatePropertyWithValue("x-dojoday-series", e.templateId);
  cal.addSubcomponent(ev);
  return cal.toString();
}

/**
 * Days (local time) on which a series actually has dates in the calendar. Expands the series with
 * ical.js and thereby honors EXDATE, a moved start, a changed count and cancelled exceptions
 * (RECURRENCE-ID with STATUS:CANCELLED), however the calendar app stored a deletion. null if the
 * text contains no recurring event.
 */
export function seriesDays(text: string, until: string): Set<string> | null {
  let cal: ICAL.Component;
  try {
    cal = new ICAL.Component(ICAL.parse(text));
  } catch {
    return null;
  }
  for (const tz of cal.getAllSubcomponents("vtimezone")) {
    try {
      ICAL.TimezoneService.register(tz);
    } catch {
      // see parseIcs
    }
  }
  const events = cal.getAllSubcomponents("vevent");
  const masterComp = events.find((v) => !v.hasProperty("recurrence-id"));
  if (!masterComp) return null;
  const master = new ICAL.Event(masterComp);
  // Cancelled exceptions count as deleted
  const cancelled = new Set<string>();
  for (const v of events) {
    const rid = v.getFirstProperty("recurrence-id");
    const ridValue = rid?.getFirstValue();
    const status = v.getFirstPropertyValue("status");
    if (rid && ridValue instanceof ICAL.Time && typeof status === "string" && status.toUpperCase() === "CANCELLED") {
      cancelled.add(localValue(rid, ridValue).slice(0, 10));
    }
  }
  const startProp = masterComp.getFirstProperty("dtstart");
  const days = new Set<string>();
  const it = master.iterator();
  // Upper bound against endless loops for series without end
  for (let i = 0, t = it.next(); t && i < 1000; i++, t = it.next()) {
    const day = localValue(startProp, t).slice(0, 10);
    if (day > until) break;
    if (!cancelled.has(day)) days.add(day);
  }
  return days;
}

/**
 * Numbers of the occurrences deleted in the calendar: expected days of the series that are
 * missing there. If more than half are missing, the series was apparently moved or rebuilt as a
 * whole; then nothing is applied.
 */
export function excludedIndices(e: SeriesEntry, t: RecurringTemplate, present: ReadonlySet<string>): number[] {
  const missing: number[] = [];
  for (let k = e.firstIndex; k < e.firstIndex + e.count; k++) {
    if (!present.has(parseDateTime(calendarDue(t, k))!.day)) missing.push(k);
  }
  return missing.length > e.count / 2 ? [] : missing;
}

/** Last expected day of a series (for `seriesDays`) */
export function seriesLastDay(e: SeriesEntry, t: RecurringTemplate): string {
  return parseDateTime(calendarDue(t, e.firstIndex + e.count - 1))!.day;
}
