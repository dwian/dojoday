/**
 * Decides when to sync and exposes the status to SyncIcon, SyncStatus and the settings page.
 * Syncs on open, when the app returns to the foreground, about every 30 seconds and shortly
 * after own changes (docs/Technik/Synchronisation.md). Never runs two syncs at once.
 */

import { invoke } from "@tauri-apps/api/core";
import type { AppService } from "./appService";
import type { EventStore } from "../storage/eventStore";
import { META_UPLOADED_HLC, syncOnce } from "../sync/syncEngine";
import { isSyncError, tauriTransport, type SyncError } from "../sync/transport";

const INTERVAL_MS = 30_000;
/** Delay after an own change so quick follow-up changes are bundled into one upload. */
const AFTER_CHANGE_MS = 2_000;

interface SyncStatus {
  configured: boolean;
  url: string | null;
  user: string | null;
}

/**
 * Turns an error into `{ code, detail }` and logs it to the console (Logcat on Android).
 * `detail` never contains passwords.
 */
export function toSyncError(e: unknown): SyncError {
  const err = isSyncError(e) ? e : { code: "unknown", detail: String(e) };
  console.warn(`[sync] ${err.code}: ${err.detail}`);
  return err;
}

export class SyncController {
  configured = $state(false);
  url = $state<string | null>(null);
  user = $state<string | null>(null);
  running = $state(false);
  lastSync = $state<Date | null>(null);
  error = $state<SyncError | null>(null);
  /** There are own changes not uploaded yet. */
  pending = $state(false);

  private interval: ReturnType<typeof setInterval> | null = null;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private rerun = false;

  constructor(
    private readonly app: AppService,
    private readonly store: EventStore,
    /** Called when new data has arrived. */
    private readonly onReceived: () => void,
  ) {}

  /** Reads the setup state from Rust and starts periodic syncing if configured. */
  async refreshStatus(): Promise<void> {
    try {
      const s = await invoke<SyncStatus>("sync_status");
      this.configured = s.configured;
      this.url = s.url;
      this.user = s.user;
    } catch (e) {
      // e.g. keystore not available
      this.configured = false;
      this.error = toSyncError(e);
    }
    if (this.configured) this.start();
    else this.stop();
    await this.refreshPending();
  }

  async refreshPending(): Promise<void> {
    try {
      const uploadedUpTo = await this.store.metaGet(META_UPLOADED_HLC);
      this.pending = this.app.ownEventsAfter(uploadedUpTo).length > 0;
    } catch {
      // Display only; an error here must not block anything.
    }
  }

  private start() {
    if (this.interval !== null) return;
    this.interval = setInterval(() => void this.run(), INTERVAL_MS);
    document.addEventListener("visibilitychange", this.onVisible);
    void this.run();
  }

  stop() {
    if (this.interval !== null) clearInterval(this.interval);
    if (this.debounce !== null) clearTimeout(this.debounce);
    this.interval = this.debounce = null;
    document.removeEventListener("visibilitychange", this.onVisible);
  }

  private onVisible = () => {
    if (document.visibilityState === "visible") void this.run();
  };

  /** After an own change: start a sync after a short delay. */
  schedule() {
    if (!this.configured) return;
    this.pending = true;
    if (this.debounce !== null) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      this.debounce = null;
      void this.run();
    }, AFTER_CHANGE_MS);
  }

  /**
   * Runs a sync. If one is already running, another one follows right after it. The promise
   * resolves when all requested syncs are done.
   */
  run(): Promise<void> {
    if (!this.configured) return Promise.resolve();
    if (this.running && this.current) {
      this.rerun = true;
      return this.current;
    }
    this.current = this.loop();
    return this.current;
  }

  private current: Promise<void> | null = null;

  private async loop(): Promise<void> {
    this.running = true;
    try {
      do {
        this.rerun = false;
        const result = await syncOnce(this.app, this.store, tauriTransport);
        // eslint-disable-next-line svelte/prefer-svelte-reactivity -- never mutated, only replaced
        this.lastSync = new Date();
        this.error = null;
        if (result.eventsReceived > 0 || result.filesNewer > 0) this.onReceived();
      } while (this.rerun);
    } catch (e) {
      this.error = toSyncError(e);
    } finally {
      this.running = false;
      await this.refreshPending();
    }
  }
}
