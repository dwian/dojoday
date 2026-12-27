/**
 * Per-device settings (not synced), stored in the WebView's localStorage. The display mode has
 * its own file (displayMode.ts) because it is applied before the app loads.
 */

import type { OverdueMode, SupervisionWindow } from "../domain/today";

const HIDE_SCHEDULED_KEY = "dojoday.hideScheduled";

/** Hide quests until their scheduled day (default: no). */
export function loadHideScheduled(): boolean {
  try {
    return localStorage.getItem(HIDE_SCHEDULED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveHideScheduled(hide: boolean): void {
  try {
    if (hide) localStorage.setItem(HIDE_SCHEDULED_KEY, "1");
    else localStorage.removeItem(HIDE_SCHEDULED_KEY);
  } catch {
    // Without storage the choice lasts until the app restarts.
  }
}

const START_PAGE_KEY = "dojoday.startPage";

/** Page opened when the app starts. */
export type StartPage = "main" | "today";

export const START_PAGES: readonly StartPage[] = ["main", "today"];

export function loadStartPage(): StartPage {
  try {
    return localStorage.getItem(START_PAGE_KEY) === "today" ? "today" : "main";
  } catch {
    return "main";
  }
}

export function saveStartPage(page: StartPage): void {
  try {
    if (page === "today") localStorage.setItem(START_PAGE_KEY, page);
    else localStorage.removeItem(START_PAGE_KEY);
  } catch {
    // Without storage the choice lasts until the app restarts.
  }
}

const OVERDUE_KEY = "dojoday.overdue";

/** Overdue entries on the "Today" page and the supervision windows (see domain/today.ts). */
export interface OverduePreference {
  mode: OverdueMode;
  windows: SupervisionWindow[];
}

/** Offered when supervision is chosen for the first time: every morning, half an hour. */
export const DEFAULT_SUPERVISION_WINDOW: SupervisionWindow = { days: [0, 1, 2, 3, 4, 5, 6], start: "08:00", minutes: 30 };

function validWindow(w: unknown): w is SupervisionWindow {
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

export function loadOverdue(): OverduePreference {
  try {
    const raw = JSON.parse(localStorage.getItem(OVERDUE_KEY) ?? "null") as Partial<OverduePreference> | null;
    if (raw && (raw.mode === "show" || raw.mode === "supervision")) {
      return { mode: raw.mode, windows: Array.isArray(raw.windows) ? raw.windows.filter(validWindow) : [] };
    }
  } catch {
    // Unreadable or missing: defaults
  }
  return { mode: "show", windows: [] };
}

export function saveOverdue(pref: OverduePreference): void {
  try {
    localStorage.setItem(OVERDUE_KEY, JSON.stringify(pref));
  } catch {
    // Without storage the choice lasts until the app restarts.
  }
}
