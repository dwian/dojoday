/**
 * Lock of the rewards after missed supervisions ("Lagerfeuer", docs/de/Funktionen/Belohnungen.md).
 * A supervision is done if no quest is overdue when its window ends, otherwise missed. Three
 * missed supervisions in a row lock the rewards; any moment afterwards without overdue quests
 * (a supervision done, also outside the windows) lifts the lock.
 *
 * Everything is derived from the events, so all devices come to the same result: overdue quests
 * only disappear through events (completed, rescheduled, deleted), so checking the state after
 * each event finds every moment without overdue quests.
 */

import { ritualDay } from "./days";
import type { AnyEvent } from "./events";
import { projectGame } from "./game";
import { parseHlc } from "./hlc";
import { todayContent, type SupervisionWindow } from "./today";

/** Missed supervisions in a row that lock the rewards */
export const MISSED_SUPERVISIONS_LOCK = 3;

/** Monday-based weekday (0 = Monday). */
function weekday(d: Date): number {
  return (d.getDay() + 6) % 7;
}

/**
 * End times (ms) of the last `count` windows that ended after `since` and up to `now`, newest
 * first. Looks back at most 400 days.
 */
export function lastWindowEnds(windows: readonly SupervisionWindow[], since: number, now: Date, count: number): number[] {
  const ends: number[] = [];
  for (let back = 0; back <= 400 && ends.length < count; back++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    const dayEnds: number[] = [];
    for (const w of windows) {
      if (!w.days.includes(weekday(day))) continue;
      const [hh, mm] = w.start.split(":").map(Number);
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hh, mm).getTime() + w.minutes * 60_000;
      if (end <= now.getTime() && end > since) dayEnds.push(end);
    }
    ends.push(...dayEnds.sort((a, b) => b - a));
    if (day.getTime() < since - 86_400_000) break;
  }
  return ends.slice(0, count);
}

/** Number of overdue quests after all events up to `at` (ms), judged at that moment. */
function overdueAt(events: readonly AnyEvent[], at: number): number {
  const until = events.filter((e) => parseHlc(e.hlc).wall <= at);
  const s = projectGame(until);
  const moment = new Date(at);
  return todayContent(s.quests, s.campaigns, s.rituals, ritualDay(moment), moment).overdue.length;
}

/**
 * True if the rewards are locked. `events`: visible events in HLC order; `windows` and `since`
 * (ms): the supervision windows and when they were last set (earlier windows do not count).
 */
export function rewardsLocked(
  events: readonly AnyEvent[],
  windows: readonly SupervisionWindow[],
  since: number,
  now: Date,
): boolean {
  const ends = lastWindowEnds(windows, since, now, MISSED_SUPERVISIONS_LOCK);
  if (ends.length < MISSED_SUPERVISIONS_LOCK) return false;
  if (ends.some((end) => overdueAt(events, end) === 0)) return false;
  // A moment without overdue quests since the oldest of these windows breaks the series.
  const oldest = ends[ends.length - 1];
  const moments = new Set(
    events
      .filter((e) => REDUCING.some((prefix) => e.type.startsWith(prefix)) && parseHlc(e.hlc).wall > oldest)
      .map((e) => parseHlc(e.hlc).wall),
  );
  for (const at of moments) if (overdueAt(events, at) === 0) return false;
  return overdueAt(events, now.getTime()) > 0;
}

/** Event types that can make overdue quests disappear */
const REDUCING = ["quest.", "campaign.", "game."];
