/** Connects the calendar sync to the CalDAV commands in Rust; credentials stay in Rust. */

import { invoke } from "@tauri-apps/api/core";
import { isSyncError } from "../sync/transport";
import { CalendarConflict, type CalendarTransport } from "./calendarSync";

/** Turns the Rust error `CALDAV_CONFLICT` into `CalendarConflict`. */
async function call<T>(cmd: string, args: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(cmd, args);
  } catch (e) {
    if (isSyncError(e) && e.code === "CALDAV_CONFLICT") throw new CalendarConflict(e.detail);
    throw e;
  }
}

export const tauriCalendar: CalendarTransport = {
  list: () => call("caldav_list", {}),
  get: (name) => call("caldav_get", { name }),
  put: (name, content, etag) => call("caldav_put", { name, content, etag }),
  delete: (name, etag) => call("caldav_delete", { name, etag }),
};

export interface CalendarInfo {
  href: string;
  name: string;
}

export interface CalendarStatus {
  configured: boolean;
  name: string | null;
  calendar: string | null;
}

export const calendarStatus = () => invoke<CalendarStatus>("caldav_status");
export const discoverCalendars = (url: string, user: string, password: string) =>
  invoke<CalendarInfo[]>("caldav_discover", { url, user, password });
export const setupCalendar = (calendar: string, name: string, user: string, password: string) =>
  invoke<void>("caldav_setup", { calendar, name, user, password });
export const disconnectCalendar = () => invoke<void>("caldav_disconnect");
