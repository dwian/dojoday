/**
 * Per-device settings (not synced), stored in the WebView's localStorage. The display mode has
 * its own file (displayMode.ts) because it is applied before the app loads.
 */

const HIDE_SCHEDULED_KEY = "dojoday.hideScheduled";

/** Hide quests and JDIs until their scheduled day (default: no). */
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
