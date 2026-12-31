/**
 * Ritual rules (docs/de/Funktionen/Rituale.md), applied per event by `projectGame` (game.ts).
 *
 * - Periods are calendar based: the ritual day, the week from Monday, the month, the year.
 * - An execution only counts if it is at least 60 seconds after the last counted one;
 *   weekly, monthly and yearly rituals count at most one execution per day.
 * - XP once per period when its target is met; partial executions earn nothing. The streak
 *   grows if the previous period was met, otherwise it restarts at 1.
 * - Attribute lock: a locked execution still counts for the streak but earns no XP.
 *
 * Results depend only on the ritual day stored in the event and on HLC order, so all devices
 * agree.
 */

import { addDays, addMonths, isDay, startOfMonth, startOfWeek, startOfYear, type Day } from "./days";
import {
  DEFAULT_RITUAL_ATTRIBUTE,
  FREQUENCIES,
  TIMES_OPTIONS,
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
  /** Target per period */
  readonly target: number;
  readonly deleted: boolean;
  /** Streak after the last counted execution, regardless of today's date (see `ritualStatus`) */
  readonly streak: number;
  readonly bestStreak: number;
  /** First day of the last period whose target was met */
  readonly lastMetPeriod: Day | null;
  /** First day of the period of the last counted execution … */
  readonly period: Day | null;
  /** … counted executions in it … */
  readonly countInPeriod: number;
  /** … and their days (not daily, for the one-per-day rule) */
  readonly periodDays: readonly Day[];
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
  periodDays: Day[];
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

/** First day of the period containing `day`. */
export function periodOf(frequency: Frequency, day: Day): Day {
  if (frequency === "weekly") return startOfWeek(day);
  if (frequency === "monthly") return startOfMonth(day);
  if (frequency === "yearly") return startOfYear(day);
  return day;
}

/** First day of the period after the one starting at `start`. */
function nextPeriod(frequency: Frequency, start: Day): Day {
  if (frequency === "monthly") return addMonths(start, 1);
  if (frequency === "yearly") return addMonths(start, 12);
  return addDays(start, frequency === "weekly" ? 7 : 1);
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
  const period = periodOf(r.frequency, day);
  if (r.period !== null && period < r.period) return; // earlier periods are closed
  if (period === r.lastMetPeriod) return; // target already met
  if (period !== r.period) {
    r.period = period;
    r.countInPeriod = 0;
    r.periodDays = [];
  }
  if (r.frequency !== "daily") {
    if (r.periodDays.includes(day)) return;
    r.periodDays.push(day);
  }
  r.lastAcceptedAt = at;
  r.countInPeriod++;
  if (r.countInPeriod < r.target) return;
  r.streak = r.lastMetPeriod !== null && nextPeriod(r.frequency, r.lastMetPeriod) === period ? r.streak + 1 : 1;
  r.lastMetPeriod = period;
  r.bestStreak = Math.max(r.bestStreak, r.streak);
  award(r, xp);
}

/** Applies one ritual event. `xp` holds the totals shared with quests (attribute lock). */
export function applyRitualEvent(e: AnyEvent, rituals: Map<string, MutableRitual>, xp: XpTotals): void {
  if (e.type === "ritual.created") {
    if (rituals.has(e.entity)) return;
    const frequency: Frequency = FREQUENCIES.includes(e.data.frequency) ? e.data.frequency : "daily";
    const options = TIMES_OPTIONS[frequency];
    const times = Math.trunc(Number((frequency === "daily" ? e.data.timesPerDay : e.data.timesPerPeriod) ?? 1));
    rituals.set(e.entity, {
      id: e.entity,
      title: e.data.title,
      difficulty: e.data.difficulty,
      attribute: isAttribute(e.data.attribute) ? e.data.attribute : DEFAULT_RITUAL_ATTRIBUTE,
      frequency,
      target: Math.min(Math.max(1, times || 1), options[options.length - 1]),
      deleted: false,
      streak: 0,
      bestStreak: 0,
      lastMetPeriod: null,
      period: null,
      countInPeriod: 0,
      periodDays: [],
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
  /** Counted executions in the current period */
  done: number;
  /** Target of the current period met */
  complete: boolean;
  /** Not daily: already performed today, so no further execution counts today */
  performedToday: boolean;
  /** Not daily, while the target is not met: last day of the current period */
  dueBy: Day | null;
}

export function ritualStatus(r: Ritual, today: Day): RitualStatus {
  const current = periodOf(r.frequency, today);
  const alive =
    r.lastMetPeriod !== null && (r.lastMetPeriod === current || nextPeriod(r.frequency, r.lastMetPeriod) === current);
  const inCurrent = r.period === current;
  const complete = r.lastMetPeriod === current;
  return {
    streak: alive ? r.streak : 0,
    done: inCurrent ? r.countInPeriod : 0,
    complete,
    performedToday: inCurrent && r.periodDays.includes(today),
    dueBy: r.frequency === "daily" || complete ? null : addDays(nextPeriod(r.frequency, current), -1),
  };
}

/** No further execution counts today. */
export function blockedToday(s: RitualStatus): boolean {
  return s.complete || s.performedToday;
}
