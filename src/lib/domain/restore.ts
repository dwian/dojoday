/**
 * Time machine (docs/de/Funktionen/Zeitmaschine.md). Events are immutable, so a `game.restored`
 * event hides all events between `until` and itself, on every device. Events after it count
 * again. A later journey to a point inside a hidden range makes that range visible again.
 */

import { formatHlc } from "./hlc";
import { orderEvents, type AnyEvent } from "./events";

interface Range {
  from: string;
  to: string;
}

/** Above every HLC: the formatted wall time starts with a digit. */
const AFTER_ALL = "~";

/**
 * Events without the hidden ones, sorted by HLC. Journeys are evaluated from the newest: one
 * inside a range hidden by a later one has no effect. So the hidden ranges never overlap, and
 * the result is always a state that really existed, plus everything after it.
 *
 * `travel` evaluates a journey to `until` as if it were made now (preview).
 */
export function visibleEvents(events: Iterable<AnyEvent>, travel?: { until: string }): AnyEvent[] {
  const ordered = orderEvents(events);
  const hidden: Range[] = travel ? [{ from: travel.until, to: AFTER_ALL }] : [];
  const inHidden = (hlc: string) => hidden.some((h) => hlc > h.from && hlc < h.to);
  for (let i = ordered.length - 1; i >= 0; i--) {
    const e = ordered[i];
    if (e.type !== "game.restored" || typeof e.data.until !== "string" || inHidden(e.hlc)) continue;
    hidden.push({ from: e.data.until, to: e.hlc });
  }
  return hidden.length === 0 ? ordered : ordered.filter((e) => !inHidden(e.hlc));
}

export interface Journey {
  /** When the journey was made (HLC of the event) */
  at: string;
  /** Target of the journey */
  until: string;
  /** Newest event before the journey: travelling there undoes it */
  before: string;
  /** False if a later journey went back before it */
  effective: boolean;
}

/** All journeys, newest first. */
export function journeys(events: Iterable<AnyEvent>): Journey[] {
  const ordered = orderEvents(events);
  const visible = new Set(visibleEvents(ordered).map((e) => e.hlc));
  const result: Journey[] = [];
  let previous = "";
  for (const e of ordered) {
    if (e.type === "game.restored" && typeof e.data.until === "string") {
      result.push({
        at: e.hlc,
        until: e.data.until,
        before: previous,
        effective: visible.has(e.hlc),
      });
    }
    previous = e.hlc;
  }
  return result.reverse();
}

/** Target for "the state at this moment": after every event up to `ms`, before any later one. */
export function untilTime(ms: number): string {
  return formatHlc({ wall: ms + 1, counter: 0, node: "" });
}

/** Wall time in milliseconds, also for targets from `untilTime`, which have no node. */
export function hlcTime(hlc: string): number {
  return Number(hlc.slice(0, hlc.indexOf("|")));
}
