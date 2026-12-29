/** Profile state derived from events; every field follows "later change wins" (by HLC). */

import { orderEvents, PROFILE_ENTITY, type AnyEvent, type OverdueSettings, type Salutation, type SupervisionWindow } from "./events";
import { parseHlc } from "./hlc";

export interface Profile {
  /** null until the start page has asked for it */
  readonly salutation: Salutation | null;
  /** ID of the skygate campaign */
  readonly skygate: string | null;
  /** Overdue quests on "Today" and the supervision windows, the same on all devices */
  readonly overdue: OverdueSettings;
  /** Time (ms) since when the supervision mode has been on; earlier windows do not count */
  readonly supervisionSince: number | null;
}

export const DEFAULT_OVERDUE: OverdueSettings = { mode: "show", windows: [] };

export function isSupervisionWindow(w: unknown): w is SupervisionWindow {
  if (typeof w !== "object" || w === null) return false;
  const r = w as Record<string, unknown>;
  return (
    Array.isArray(r.days) &&
    r.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
    typeof r.start === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(r.start) &&
    typeof r.minutes === "number" &&
    r.minutes > 0
  );
}

/** Valid settings or null. Invalid windows are dropped. */
export function overdueSettings(v: unknown): OverdueSettings | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Partial<OverdueSettings>;
  if (r.mode !== "show" && r.mode !== "supervision") return null;
  return { mode: r.mode, windows: Array.isArray(r.windows) ? r.windows.filter(isSupervisionWindow) : [] };
}

export function projectProfile(events: Iterable<AnyEvent>): Profile {
  let salutation: Salutation | null = null;
  let skygate: string | null = null;
  let overdue = DEFAULT_OVERDUE;
  let supervisionSince: number | null = null;
  for (const e of orderEvents(events)) {
    if (e.type !== "profile.updated" || e.entity !== PROFILE_ENTITY) continue;
    if (e.data.salutation !== undefined) salutation = e.data.salutation;
    if (e.data.skygate !== undefined) skygate = typeof e.data.skygate === "string" && e.data.skygate ? e.data.skygate : null;
    const next = overdueSettings(e.data.overdue);
    if (next) {
      if (next.mode !== "supervision") supervisionSince = null;
      else if (overdue.mode !== "supervision") supervisionSince = parseHlc(e.hlc).wall;
      overdue = next;
    }
  }
  return { salutation, skygate, overdue, supervisionSince };
}
