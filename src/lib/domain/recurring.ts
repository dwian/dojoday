/**
 * Recurring quests (docs/de/Funktionen/Wiederkehrende-Quests.md).
 *
 * A template creates occurrences as ordinary quests with ID `<template>:<k>`. At most one
 * occurrence is open; the next one is created once the previous one is completed or deleted
 * (skipped). `pendingOccurrences` computes which quests are due; AppService creates them.
 */

import { addDays, addMonths, lastOfMonth, type Day } from "./days";
import {
  DEFAULT_QUEST_ATTRIBUTE,
  isAttribute,
  type AnyEvent,
  type Attribute,
  type Difficulty,
  type RecurrenceAnchor,
  type RecurrenceUnit,
} from "./events";
import type { Quest } from "./quests";
import { formatDateTime, parseDateTime, type DateTimeValue } from "./schedule";

/** Upper bound for "every N …" */
const MAX_EVERY = 99;

export interface RecurringTemplate {
  readonly id: string;
  readonly title: string;
  readonly difficulty: Difficulty;
  readonly attribute: Attribute;
  readonly every: number;
  readonly unit: RecurrenceUnit;
  readonly anchor: RecurrenceAnchor;
  /** First due date */
  readonly start: DateTimeValue;
  /** Series ended */
  readonly ended: boolean;
  /**
   * Highest number of an occurrence removed by a reset (otherwise 0). New occurrences get a
   * higher number so no ID is used twice.
   */
  readonly floor: number;
  /** Future occurrences to skip (numbers), calendar anchor only */
  readonly skipped: readonly number[];
  /** Existing quest that became the first occurrence */
  readonly first: string | null;
}

export type MutableTemplate = { -readonly [K in keyof RecurringTemplate]: RecurringTemplate[K] } & {
  skipped: number[];
};

const UNITS: readonly RecurrenceUnit[] = ["day", "week", "month", "year"];

function validEvery(v: unknown): number | null {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= MAX_EVERY ? n : null;
}

export function applyRecurringEvent(e: AnyEvent, templates: Map<string, MutableTemplate>): void {
  if (e.type === "recurring.created") {
    if (templates.has(e.entity) || !parseDateTime(e.data.start)) return;
    templates.set(e.entity, {
      id: e.entity,
      title: e.data.title,
      difficulty: e.data.difficulty,
      attribute: isAttribute(e.data.attribute) ? e.data.attribute : DEFAULT_QUEST_ATTRIBUTE,
      every: validEvery(e.data.every) ?? 1,
      unit: UNITS.includes(e.data.unit) ? e.data.unit : "month",
      anchor: e.data.anchor === "completion" ? "completion" : "calendar",
      start: e.data.start,
      ended: false,
      floor: 0,
      skipped: [],
      first: typeof e.data.first === "string" && e.data.first ? e.data.first : null,
    });
    return;
  }
  const t = templates.get(e.entity);
  if (!t) return;
  switch (e.type) {
    case "recurring.updated":
      if (e.data.title !== undefined) t.title = e.data.title;
      if (e.data.difficulty !== undefined) t.difficulty = e.data.difficulty;
      if (isAttribute(e.data.attribute)) t.attribute = e.data.attribute;
      if (validEvery(e.data.every) !== null) t.every = validEvery(e.data.every)!;
      if (e.data.unit !== undefined && UNITS.includes(e.data.unit)) t.unit = e.data.unit;
      if (e.data.anchor === "calendar" || e.data.anchor === "completion") t.anchor = e.data.anchor;
      break;
    case "recurring.deleted":
      t.ended = true;
      break;
    case "recurring.restored":
      t.ended = false;
      break;
    case "recurring.skipped": {
      const k = Math.trunc(Number(e.data.index));
      if (Number.isInteger(k) && k >= 1 && !t.skipped.includes(k)) t.skipped.push(k);
      break;
    }
  }
}

/** `day` plus `times` × the interval. A week is 7 days, a year 12 months. */
export function addInterval(day: Day, every: number, unit: RecurrenceUnit, times = 1): Day {
  const n = every * times;
  switch (unit) {
    case "day":
      return addDays(day, n);
    case "week":
      return addDays(day, 7 * n);
    case "month":
      return addMonths(day, n);
    case "year":
      return addMonths(day, 12 * n);
  }
}

/**
 * Monthly series starting on the 29th or later mean "last day of the month" (like
 * BYMONTHDAY=-1 in the calendar). A date on the 29th or 30th therefore moves one or two days
 * later in some months; this is intended.
 */
export function isMonthEnd(t: Pick<RecurringTemplate, "unit" | "start">): boolean {
  return t.unit === "month" && Number(parseDateTime(t.start)!.day.slice(8, 10)) >= 29;
}

/** Due date of occurrence k (k ≥ 1) with calendar anchor; same time as the first one. */
export function calendarDue(t: RecurringTemplate, k: number): DateTimeValue {
  const start = parseDateTime(t.start)!;
  // Always count months from the first date so the 31st does not permanently become the 28th.
  const day = addInterval(start.day, t.every, t.unit, k - 1);
  // The first occurrence keeps the entered day (see pendingOccurrences).
  return formatDateTime(k > 1 && isMonthEnd(t) ? lastOfMonth(day) : day, start.time);
}

/** Occurrence number: 1 for an adopted first quest, otherwise taken from the ID. */
export function occurrenceNumber(questId: string, t: Pick<RecurringTemplate, "id" | "first">): number | null {
  return questId === t.first ? 1 : occurrenceIndex(questId, t.id);
}

/** Occurrence number from an ID `<template>:<k>`, otherwise null. */
export function occurrenceIndex(questId: string, templateId: string): number | null {
  const prefix = `${templateId}:`;
  if (!questId.startsWith(prefix)) return null;
  const k = Number(questId.slice(prefix.length));
  return Number.isInteger(k) && k >= 1 ? k : null;
}

export interface PendingOccurrence {
  id: string;
  template: string;
  title: string;
  difficulty: Difficulty;
  attribute: Attribute;
  due: DateTimeValue;
}

/** Guard against endless loops while skipping missed calendar dates. */
const MAX_SKIP = 10_000;

/**
 * Occurrences to create now (at most one per template). Called by AppService on start and
 * after changes. `completedDay` returns the ritual day on which a quest was completed.
 */
export function pendingOccurrences(
  templates: Iterable<RecurringTemplate>,
  quests: ReadonlyMap<string, Quest>,
  today: Day,
  completedDay: (q: Quest) => Day | null,
): PendingOccurrence[] {
  const result: PendingOccurrence[] = [];
  for (const t of templates) {
    if (t.ended) continue;

    // Last occurrence of this template (highest number above those removed by a reset)
    let last: Quest | null = null;
    let lastIndex = t.floor;
    for (const q of quests.values()) {
      if (q.template !== t.id) continue;
      const k = occurrenceNumber(q.id, t);
      if (k !== null && k > lastIndex) {
        last = q;
        lastIndex = k;
      }
    }

    let index: number;
    let due: DateTimeValue;
    if (!last && t.floor === 0) {
      index = 1;
      due = t.start;
    } else {
      // At most one open occurrence. Without `last`, a reset removed all previous ones;
      // they count as completed or skipped.
      if (last && !last.completedAt && !last.deleted) continue;
      const startTime = parseDateTime(t.start)!.time;
      if (t.anchor === "completion") {
        index = lastIndex + 1;
        // Skipped (deleted, not completed): count from today
        const base = (last?.completedAt ? completedDay(last) : null) ?? today;
        due = formatDateTime(addInterval(base, t.every, t.unit), startTime);
      } else {
        // Calendar anchor: next date from today on; missed and skipped dates are passed over
        index = lastIndex + 1;
        let guard = 0;
        while (
          (parseDateTime(calendarDue(t, index))!.day < today || t.skipped.includes(index)) &&
          guard++ < MAX_SKIP
        )
          index++;
        due = calendarDue(t, index);
      }
    }

    const id = `${t.id}:${index}`;
    if (quests.has(id)) continue;
    result.push({ id, template: t.id, title: t.title, difficulty: t.difficulty, attribute: t.attribute, due });
  }
  return result;
}
