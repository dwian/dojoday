/**
 * Storage interface for events, implemented by SqliteEventStore (app) and InMemoryEventStore
 * (tests). Game logic and UI never see SQLite. Each method is at most one database statement,
 * so no transactions across calls are needed.
 */

import { requiresNewerApp, type AnyEvent } from "../domain/events";

export interface LoadResult {
  /** Applicable events, sorted by HLC. */
  events: AnyEvent[];
  /** Number of events that need a newer app version. */
  newerCount: number;
}

/** Separates applicable events from those that need a newer app version. */
export function splitByVersion(all: AnyEvent[]): LoadResult {
  const events = all.filter((e) => !requiresNewerApp(e));
  return { events, newerCount: all.length - events.length };
}

export interface EventStore {
  /**
   * Stores an event; an event with a known ID is ignored, so a repeated sync stores nothing
   * twice. Returns true if the event was new.
   */
  append(event: AnyEvent): Promise<boolean>;

  /** All stored events sorted by HLC. Events that need a newer app version are only counted. */
  load(): Promise<LoadResult>;

  /** All stored events with their payload, including those of newer app versions (for backups). */
  all(): Promise<AnyEvent[]>;

  /** Largest stored HLC as text, or null for an empty log. */
  maxHlc(): Promise<string | null>;

  /** Creates a value if missing and returns the stored one, e.g. for the device ID. */
  metaGetOrInit(key: string, initial: string): Promise<string>;

  metaGet(key: string): Promise<string | null>;

  /** Replaces an existing value. */
  metaSet(key: string, value: string): Promise<void>;

  /** Names of the cloud log files already processed. */
  syncedFiles(): Promise<Set<string>>;

  /** Idempotent. */
  markFileSynced(name: string): Promise<void>;

  /**
   * Forgets the sync state (processed files, last uploaded HLC), e.g. when connecting to a new
   * or emptied server. Events are kept.
   */
  clearSyncState(): Promise<void>;
}

/** In-memory storage for tests. */
export class InMemoryEventStore implements EventStore {
  private readonly events = new Map<string, AnyEvent>();
  private readonly meta = new Map<string, string>();

  async append(event: AnyEvent): Promise<boolean> {
    if (this.events.has(event.id)) return false;
    this.events.set(event.id, event);
    return true;
  }

  async load(): Promise<LoadResult> {
    return splitByVersion(
      [...this.events.values()].sort((a, b) => (a.hlc < b.hlc ? -1 : a.hlc > b.hlc ? 1 : 0)),
    );
  }

  async all(): Promise<AnyEvent[]> {
    return [...this.events.values()];
  }

  async maxHlc(): Promise<string | null> {
    let max: string | null = null;
    for (const e of this.events.values()) if (max === null || e.hlc > max) max = e.hlc;
    return max;
  }

  private readonly files = new Set<string>();

  async metaGetOrInit(key: string, initial: string): Promise<string> {
    if (!this.meta.has(key)) this.meta.set(key, initial);
    return this.meta.get(key)!;
  }

  async metaGet(key: string): Promise<string | null> {
    return this.meta.get(key) ?? null;
  }

  async metaSet(key: string, value: string): Promise<void> {
    this.meta.set(key, value);
  }

  async syncedFiles(): Promise<Set<string>> {
    return new Set(this.files);
  }

  async markFileSynced(name: string): Promise<void> {
    this.files.add(name);
  }

  async clearSyncState(): Promise<void> {
    this.files.clear();
    for (const key of [...this.meta.keys()]) if (key.startsWith("sync_")) this.meta.delete(key);
  }
}
