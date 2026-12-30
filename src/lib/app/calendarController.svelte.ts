/**
 * Runs the calendar sync and exposes its status to CalendarSettings and CalendarSyncButton.
 * Syncs when the app opens and on demand (docs/de/Funktionen/Kalender.md).
 */

import type { AppService } from "./appService";
import type { EventStore } from "../storage/eventStore";
import { syncCalendar, type CalendarResult, type CalendarState } from "../calendar/calendarSync";
import { calendarStatus, disconnectCalendar, setupCalendar, tauriCalendar } from "../calendar/transport";
import { toSyncError } from "./syncController.svelte";
import type { SyncError } from "../sync/transport";

/** Meta key for the per-device sync state in the database */
const META_STATE = "calendar_state";

export class CalendarController {
  configured = $state(false);
  name = $state<string | null>(null);
  running = $state(false);
  lastSync = $state<Date | null>(null);
  lastResult = $state<CalendarResult | null>(null);
  error = $state<SyncError | null>(null);

  private calendar: string | null = null;

  constructor(
    private readonly app: AppService,
    private readonly store: EventStore,
    /** Runs before each calendar sync (the WebDAV sync, to work on the latest state) */
    private readonly before: () => Promise<void>,
    /** Called after changes from the calendar were applied */
    private readonly onChanged: () => void,
  ) {}

  async refreshStatus(): Promise<void> {
    try {
      const s = await calendarStatus();
      this.configured = s.configured;
      this.name = s.name;
      this.calendar = s.calendar;
    } catch (e) {
      this.configured = false;
      this.error = toSyncError(e);
    }
  }

  private async loadState(): Promise<CalendarState> {
    const fresh = { calendar: this.calendar ?? "", items: {} };
    try {
      const raw = await this.store.metaGet(META_STATE);
      const s = raw ? (JSON.parse(raw) as CalendarState) : null;
      return s && s.calendar === this.calendar ? s : fresh;
    } catch {
      return fresh;
    }
  }

  async run(): Promise<void> {
    if (!this.configured || this.running) return;
    this.running = true;
    try {
      await this.before().catch(() => {});
      const state = await this.loadState();
      try {
        // eslint-disable-next-line svelte/prefer-svelte-reactivity -- only a timestamp for DTSTAMP, not reactive
        this.lastResult = await syncCalendar(this.app, tauriCalendar, state, new Date());
      } finally {
        // Save what was written so far, even after an error
        await this.store.metaSet(META_STATE, JSON.stringify(state));
      }
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- never mutated, only replaced
      this.lastSync = new Date();
      this.error = null;
      if (this.lastResult.imported > 0) this.onChanged();
    } catch (e) {
      this.error = toSyncError(e);
    } finally {
      this.running = false;
    }
  }

  async setup(calendar: string, name: string, user: string, password: string): Promise<void> {
    await setupCalendar(calendar, name, user, password);
    await this.refreshStatus();
    await this.run();
  }

  /** Disconnects this device; entries in the calendar remain. */
  async disconnect(): Promise<void> {
    await disconnectCalendar();
    await this.store.metaSet(META_STATE, "");
    this.lastResult = null;
    this.lastSync = null;
    await this.refreshStatus();
  }
}
