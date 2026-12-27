/**
 * Display mode per device, not synced. Stored in the WebView's localStorage because it must be
 * known before the database loads; otherwise the wrong color scheme flashes on start. A small
 * script in `src/app.html` applies it before the first paint.
 */

export type DisplayMode = "system" | "light" | "dark" | "rainbow";

export const DISPLAY_MODES: readonly DisplayMode[] = ["system", "light", "dark", "rainbow"];

/** Must match the script in `src/app.html`. */
const DISPLAY_MODE_KEY = "dojoday.displayMode";

function isDisplayMode(v: unknown): v is DisplayMode {
  return typeof v === "string" && (DISPLAY_MODES as readonly string[]).includes(v);
}

export function loadDisplayMode(): DisplayMode {
  try {
    const v = localStorage.getItem(DISPLAY_MODE_KEY);
    return isDisplayMode(v) ? v : "system";
  } catch {
    return "system";
  }
}

/** Sets the scheme on the root element; "system" removes it. */
function applyDisplayMode(mode: DisplayMode): void {
  const root = document.documentElement;
  if (mode === "system") delete root.dataset.theme;
  else root.dataset.theme = mode;
}

export function saveDisplayMode(mode: DisplayMode): void {
  try {
    if (mode === "system") localStorage.removeItem(DISPLAY_MODE_KEY);
    else localStorage.setItem(DISPLAY_MODE_KEY, mode);
  } catch {
    // Without storage the choice lasts until the app restarts.
  }
  applyDisplayMode(mode);
}
