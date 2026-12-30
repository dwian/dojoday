/**
 * Ritual rules (docs/de/Funktionen/Rituale.md), applied per event by `projectGame` (game.ts).
 *
 * - An execution only counts if it is at least 60 seconds after the last counted one.
 * - Daily: XP once per day when the daily target is met; the streak grows if the previous day
 *   was met, otherwise it restarts at 1.
 * - Weekly/monthly: the streak breaks when the period after the last execution has passed.
 *   XP and streak +1 only if at least 2/3 of the period have passed since the last counted
 *   execution; earlier executions only extend the deadline.
 * - Attribute lock: a locked execution still counts for the streak but earns no XP.
 *
 * Results depend only on the ritual day stored in the event and on HLC order, so all devices
 * agree.
 */

import { addDays, addMonths, daysBetween, isDay, type Day } from "./days";
import {
  DEFAULT_RITUAL_ATTRIBUTE,
  MAX_TIMES_PER_DAY,
  isAttribute,
  type AnyEvent,
  type Attribute,
  type Difficulty,
  type Frequency,
  type RitualStep,
} from "./events";
import { parseHlc } from "./hlc";
import { lockedAttributes, ritualXp, type XpTotals } from "./xp";

/** Minimum gap between two counted executions. */
export const MIN_PERFORM_GAP_MS = 60_000;

export interface Ritual {
  readonly id: string;
  readonly title: string;
  readonly difficulty: Difficulty;
  readonly attribute: Attribute;
  readonly frequency: Frequency;
  /** Daily target (daily rituals only, otherwise 1) */
  readonly timesPerDay: number;
  readonly deleted: boolean;
  /** Streak after the last counted execution, regardless of today's date (see `ritualStatus`) */
  readonly streak: number;
  readonly bestStreak: number;
  /** Day of the last counted execution */
  readonly lastCountedDay: Day | null;
  /** Day of any last execution; sets the deadline for weekly/monthly rituals */
  readonly lastAnyDay: Day | null;
  /** Daily: day and number of executions on that day */
  readonly countDay: Day | null;
  readonly countOnDay: number;
  /** Time (ms) of the last counted execution, for the 60-second rule */
  readonly lastAcceptedAt: number | null;
  /** Total XP earned */
  readonly xp: number;
  /** Checklist items (unordered) */
  readonly steps: readonly RitualStep[];
  /** Checked items of the current execution … */
  readonly checked: ReadonlySet<string>;
  /** … on this ritual day (on other days the checklist is empty) */
  readonly checkedDay: Day | null;
}

export type MutableRitual = { -readonly [K in keyof Ritual]: Ritual[K] } & {
  steps: RitualStep[];
  checked: Set<string>;
};

/** Items checked today that still exist. Used by the start page checklist. */
export function checkedToday(r: Ritual, today: Day): Set<string> {
  if (r.checkedDay !== today) return new Set();
  return new Set(r.steps.filter((s) => r.checked.has(s.id)).map((s) => s.id));
}

function validSteps(v: unknown): RitualStep[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  // Copy: event data must not be mutated.
  return v
    .filter((s): s is RitualStep => {
      const ok = !!s && typeof s.id === "string" && typeof s.title === "string" && !!s.title.trim() && !seen.has(s.id);
      if (ok) seen.add(s.id);
      return ok;
    })
    .map((s) => ({ id: s.id, title: s.title.trim() }));
}

/** End of the period starting at `from` (weekly: 7 days, monthly: same date next month). */
function periodEnd(frequency: Frequency, from: Day): Day {
  return frequency === "monthly" ? addMonths(from, 1) : addDays(from, frequency === "weekly" ? 7 : 1);
}

/** Minimum days between counted executions for XP: 2/3 of the period, rounded up (weekly: 5). */
function minDaysForXp(frequency: Frequency, from: Day): number {
  if (frequency === "daily") return 1;
  return Math.ceil((daysBetween(from, periodEnd(frequency, from)) * 2) / 3);
}

function award(r: MutableRitual, xp: XpTotals) {
  if (lockedAttributes(xp.byAttribute).includes(r.attribute)) return;
  const amount = ritualXp(r.difficulty, r.streak);
  r.xp += amount;
  xp.total += amount;
  xp.byAttribute[r.attribute] += amount;
}

function perform(r: MutableRitual, day: Day, at: number, xp: XpTotals) {
  if (r.deleted) return;
  if (r.lastAcceptedAt !== null && at - r.lastAcceptedAt < MIN_PERFORM_GAP_MS) return;

  if (r.frequency === "daily") {
    // A day already counted, or an earlier one, does not count again.
    if (r.lastCountedDay !== null && day <= r.lastCountedDay) return;
    r.lastAcceptedAt = at;
    if (r.countDay !== day) {
      r.countDay = day;
      r.countOnDay = 0;
    }
    r.countOnDay++;
    if (r.countOnDay < r.timesPerDay) return; // daily target not met yet
    r.streak = r.lastCountedDay !== null && daysBetween(r.lastCountedDay, day) === 1 ? r.streak + 1 : 1;
    r.lastCountedDay = day;
    r.bestStreak = Math.max(r.bestStreak, r.streak);
    award(r, xp);
    return;
  }

  // Weekly and monthly
  if (r.lastAnyDay !== null && day < r.lastAnyDay) return; // older days are ignored
  r.lastAcceptedAt = at;
  if (r.lastAnyDay !== null && day > periodEnd(r.frequency, r.lastAnyDay)) r.streak = 0;
  const counted =
    r.streak === 0 ||
    r.lastCountedDay === null ||
    daysBetween(r.lastCountedDay, day) >= minDaysForXp(r.frequency, r.lastCountedDay);
  r.lastAnyDay = day;
  if (!counted) return;
  r.streak++;
  r.lastCountedDay = day;
  r.bestStreak = Math.max(r.bestStreak, r.streak);
  award(r, xp);
}

/** Applies one ritual event. `xp` holds the totals shared with quests (attribute lock). */
export function applyRitualEvent(e: AnyEvent, rituals: Map<string, MutableRitual>, xp: XpTotals): void {
  if (e.type === "ritual.created") {
    if (rituals.has(e.entity)) return;
    const frequency: Frequency = e.data.frequency === "weekly" || e.data.frequency === "monthly" ? e.data.frequency : "daily";
    const times = Math.trunc(Number(e.data.timesPerDay ?? 1));
    rituals.set(e.entity, {
      id: e.entity,
      title: e.data.title,
      difficulty: e.data.difficulty,
      attribute: isAttribute(e.data.attribute) ? e.data.attribute : DEFAULT_RITUAL_ATTRIBUTE,
      frequency,
      timesPerDay: frequency === "daily" ? Math.min(Math.max(1, times || 1), MAX_TIMES_PER_DAY) : 1,
      deleted: false,
      streak: 0,
      bestStreak: 0,
      lastCountedDay: null,
      lastAnyDay: null,
      countDay: null,
      countOnDay: 0,
      lastAcceptedAt: null,
      xp: 0,
      steps: validSteps(e.data.steps),
      checked: new Set(),
      checkedDay: null,
    });
    return;
  }

  const r = rituals.get(e.entity);
  if (!r) return;

  switch (e.type) {
    case "ritual.updated":
      if (e.data.title !== undefined) r.title = e.data.title;
      if (e.data.difficulty !== undefined) r.difficulty = e.data.difficulty;
      if (isAttribute(e.data.attribute)) r.attribute = e.data.attribute;
      break;
    case "ritual.performed":
      if (isDay(e.data.day)) perform(r, e.data.day, parseHlc(e.hlc).wall, xp);
      // Every execution clears the checklist; later checks belong to the next execution.
      r.checked = new Set();
      r.checkedDay = null;
      break;
    case "ritual.stepSet": {
      const title = typeof e.data.title === "string" ? e.data.title.trim() : "";
      if (typeof e.data.id !== "string" || !title) break;
      const id = e.data.id;
      r.steps = r.steps.some((s) => s.id === id)
        ? r.steps.map((s) => (s.id === id ? { id, title } : s))
        : [...r.steps, { id, title }];
      break;
    }
    case "ritual.stepRemoved":
      r.steps = r.steps.filter((s) => s.id !== e.data.id);
      r.checked.delete(e.data.id);
      break;
    case "ritual.stepChecked":
      if (!isDay(e.data.day) || typeof e.data.id !== "string") break;
      if (r.checkedDay !== e.data.day) {
        r.checked = new Set();
        r.checkedDay = e.data.day;
      }
      if (e.data.checked) r.checked.add(e.data.id);
      else r.checked.delete(e.data.id);
      break;
    case "ritual.deleted":
      r.deleted = true;
      break;
    case "ritual.restored":
      r.deleted = false;
      break;
  }
}

/** Ritual state relative to today's ritual day, as shown on the start page. */
export interface RitualStatus {
  /** Current streak; 0 if it has broken since */
  streak: number;
  /** Daily: executions today */
  doneToday: number;
  /** Daily: today's target met */
  completeToday: boolean;
  /** Weekly/monthly: from this day on an execution earns XP again (null: right away) */
  xpFrom: Day | null;
  /** Weekly/monthly: deadline to keep the streak */
  dueBy: Day | null;
}

export function ritualStatus(r: Ritual, today: Day): RitualStatus {
  if (r.frequency === "daily") {
    const alive =
      r.lastCountedDay !== null && (r.lastCountedDay === today || daysBetween(r.lastCountedDay, today) === 1);
    const doneToday = r.countDay === today ? r.countOnDay : 0;
    return {
      streak: alive ? r.streak : 0,
      doneToday,
      completeToday: r.lastCountedDay === today,
      xpFrom: null,
      dueBy: null,
    };
  }
  const dueBy = r.lastAnyDay !== null ? periodEnd(r.frequency, r.lastAnyDay) : null;
  const alive = dueBy !== null && today <= dueBy;
  const xpFrom =
    alive && r.lastCountedDay !== null ? addDays(r.lastCountedDay, minDaysForXp(r.frequency, r.lastCountedDay)) : null;
  return {
    streak: alive ? r.streak : 0,
    doneToday: r.lastAnyDay === today ? 1 : 0,
    completeToday: false,
    xpFrom: xpFrom !== null && xpFrom > today ? xpFrom : null,
    dueBy: alive ? dueBy : null,
  };
}
