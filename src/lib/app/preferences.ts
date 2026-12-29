/**
 * Per-device settings (not synced), stored in the WebView's localStorage. The display mode has
 * its own file (displayMode.ts) because it is applied before the app loads.
 */

import type { OverdueSettings } from "../domain/events";
import { overdueSettings } from "../domain/profile";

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

/**
 * Supervision settings stored per device by earlier versions; returned once and removed, so
 * the session can move them into the synced profile.
 */
export function takeLegacyOverdue(): OverdueSettings | null {
  try {
    const raw = localStorage.getItem(OVERDUE_KEY);
    if (raw === null) return null;
    localStorage.removeItem(OVERDUE_KEY);
    return overdueSettings(JSON.parse(raw));
  } catch {
    return null;
  }
}
