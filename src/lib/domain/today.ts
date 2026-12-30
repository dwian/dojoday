/**
 * Content of the "Today" page (docs/de/Funktionen/Heute.md): what is due or scheduled for today,
 * the rituals still open today, all open JDIs and the number of entries completed today.
 */

import { isActionable, type Campaign } from "./campaigns";
import { addDays, ritualDay, type Day } from "./days";
import { parseHlc } from "./hlc";
import type { Quest } from "./quests";
import { ritualStatus, type Ritual } from "./rituals";
import { dueSortKey, formatDateTime, isScheduledAhead, parseDateTime } from "./schedule";
import type { OverdueSettings, SupervisionWindow } from "./events";

/** Overdue entries: always on the page, or only during a supervision. */
export type OverdueMode = OverdueSettings["mode"];

export interface TodayContent {
  /**
   * Quests due or scheduled today or earlier, not overdue (see `overdue`), and all unlocked quests
   * of active campaigns. A quest scheduled for a later time appears from that time on; the time of
   * a due date does not matter here.
   */
  quests: Quest[];
  /** Quests due on an earlier day */
  overdue: Quest[];
  /** All open JDIs (they have no dates) */
  jdis: Quest[];
  /** Rituals that can still be performed today */
  rituals: Ritual[];
  /** Quests, JDIs and rituals completed today */
  doneToday: number;
}

/** Due on a day before today. Entries due today stay on the page even after their time. */
export function overdueSince(q: Pick<Quest, "due">, today: Day): boolean {
  const p = q.due ? parseDateTime(q.due) : null;
  return p !== null && p.day < today;
}

/**
 * Due or scheduled today or on an earlier day, or an (unlocked, see `isActionable`) quest of a
 * campaign; in every case not scheduled for a later time.
 */
function isForToday(q: Quest, today: Day, now: Date): boolean {
  const due = q.due ? parseDateTime(q.due) : null;
  const scheduled = q.scheduled ? parseDateTime(q.scheduled) : null;
  const dated = (due !== null && due.day <= today) || (scheduled !== null && scheduled.day <= today);
  if (!dated && !q.campaign) return false;
  return overdueSince(q, today) || !(q.scheduled && isScheduledAhead(q.scheduled, now, today));
}

/**
 * Sort by remaining time until due: overdue and timed entries first, entries due later or only
 * scheduled after them (earliest scheduled first). Campaign quests without due date come last.
 */
export function byRemainingTime(a: Quest, b: Quest): number {
  const last = (q: Quest) => (q.campaign && !q.due ? 1 : 0);
  const ka = `${last(a)}|${dueSortKey(a.due)}|${dueSortKey(a.scheduled)}|${a.id}`;
  const kb = `${last(b)}|${dueSortKey(b.due)}|${dueSortKey(b.scheduled)}|${b.id}`;
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

/** Ritual can still be performed today and earns something (weekly/monthly: XP again). */
function openToday(r: Ritual, today: Day): boolean {
  const s = ritualStatus(r, today);
  if (r.frequency === "daily") return !s.completeToday;
  return s.doneToday === 0 && s.xpFrom === null;
}

/** Performed today (daily: target met). */
export function doneTodayRitual(r: Ritual, today: Day): boolean {
  const s = ritualStatus(r, today);
  return r.frequency === "daily" ? s.completeToday : s.doneToday > 0;
}

/** Ritual day of the completion, or null while open. */
export function completedOn(q: Quest): Day | null {
  return q.completedAt ? ritualDay(new Date(parseHlc(q.completedAt).wall)) : null;
}

export function todayContent(
  quests: ReadonlyMap<string, Quest>,
  campaigns: ReadonlyMap<string, Campaign>,
  rituals: ReadonlyMap<string, Ritual>,
  today: Day,
  now: Date,
): TodayContent {
  const actionable = [...quests.values()].filter((q) => isActionable(q, quests, campaigns));
  const regular = actionable.filter((q) => q.kind === "quest" && isForToday(q, today, now));
  const liveRituals = [...rituals.values()].filter((r) => !r.deleted);
  const doneQuests = [...quests.values()].filter((q) => !q.deleted && completedOn(q) === today).length;
  return {
    quests: regular.filter((q) => !overdueSince(q, today)).sort(byRemainingTime),
    overdue: regular.filter((q) => overdueSince(q, today)).sort(byRemainingTime),
    jdis: actionable.filter((q) => q.kind === "jdi").sort(byRemainingTime),
    rituals: liveRituals.filter((r) => openToday(r, today)),
    doneToday: doneQuests + liveRituals.filter((r) => doneTodayRitual(r, today)).length,
  };
}

/** Entries completed today per section of the main page. */
export function doneTodayByKind(
  quests: ReadonlyMap<string, Quest>,
  rituals: ReadonlyMap<string, Ritual>,
  today: Day,
): { jdi: number; quest: number; ritual: number } {
  const done = [...quests.values()].filter((q) => !q.deleted && completedOn(q) === today);
  return {
    jdi: done.filter((q) => q.kind === "jdi").length,
    quest: done.filter((q) => q.kind === "quest").length,
    ritual: [...rituals.values()].filter((r) => !r.deleted && doneTodayRitual(r, today)).length,
  };
}

/** New due date `days` after today, keeping the time of the old one. */
export function moveDue(due: string | null, today: Day, days: number): string {
  const p = due ? parseDateTime(due) : null;
  return formatDateTime(addDays(today, days), p?.time ?? null);
}

export type { SupervisionWindow };

/** Monday-based weekday (0 = Monday). */
function weekday(d: Date): number {
  return (d.getDay() + 6) % 7;
}

function startOn(day: Date, start: string): Date {
  const [hh, mm] = start.split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hh, mm);
}

/** True if `now` lies in one of the windows (a window may run past midnight). */
export function inSupervision(windows: readonly SupervisionWindow[], now: Date): boolean {
  for (const w of windows) {
    for (const back of [0, 1]) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
      if (!w.days.includes(weekday(day))) continue;
      const from = startOn(day, w.start);
      const to = new Date(from.getTime() + w.minutes * 60_000);
      if (now >= from && now < to) return true;
    }
  }
  return false;
}

/** Start of the next window after `now` (within a week), or null without windows. */
export function nextSupervision(windows: readonly SupervisionWindow[], now: Date): Date | null {
  let next: Date | null = null;
  for (const w of windows) {
    for (let i = 0; i <= 7; i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      if (!w.days.includes(weekday(day))) continue;
      const from = startOn(day, w.start);
      if (from > now && (next === null || from < next)) next = from;
    }
  }
  return next;
}
