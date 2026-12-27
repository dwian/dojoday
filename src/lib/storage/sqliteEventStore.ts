/** Event storage in SQLite via the official Tauri SQL plugin. Schema: `src-tauri/migrations/`. */

import Database from "@tauri-apps/plugin-sql";
import { invoke } from "@tauri-apps/api/core";
import { requiresNewerApp, type AnyEvent } from "../domain/events";
import { splitByVersion, type EventStore, type LoadResult } from "./eventStore";

interface EventRow {
  id: string;
  device: string;
  hlc: string;
  type: string;
  entity: string;
  data: string;
  v: number;
}

export class SqliteEventStore implements EventStore {
  private constructor(private readonly db: Database) {}

  /** Pending migrations run automatically on open. The path comes from Rust (storage.rs). */
  static async open(): Promise<SqliteEventStore> {
    return new SqliteEventStore(await Database.load(await invoke<string>("db_url")));
  }

  async append(e: AnyEvent): Promise<boolean> {
    const result = await this.db.execute(
      `INSERT OR IGNORE INTO events (id, device, hlc, type, entity, data, v)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [e.id, e.device, e.hlc, e.type, e.entity, JSON.stringify(e.data), e.v],
    );
    return result.rowsAffected === 1;
  }

  async load(): Promise<LoadResult> {
    const rows = await this.db.select<EventRow[]>(
      "SELECT id, device, hlc, type, entity, data, v FROM events ORDER BY hlc, id",
    );
    // Payloads of newer versions are not parsed; their format is unknown.
    return splitByVersion(
      rows.map(
        (row) =>
          ({ ...row, data: requiresNewerApp(row) ? {} : JSON.parse(row.data) }) as AnyEvent,
      ),
    );
  }

  async all(): Promise<AnyEvent[]> {
    const rows = await this.db.select<EventRow[]>(
      "SELECT id, device, hlc, type, entity, data, v FROM events ORDER BY hlc, id",
    );
    return rows.map((row) => ({ ...row, data: JSON.parse(row.data) }) as AnyEvent);
  }

  async maxHlc(): Promise<string | null> {
    const rows = await this.db.select<{ hlc: string | null }[]>(
      "SELECT MAX(hlc) AS hlc FROM events",
    );
    return rows[0]?.hlc ?? null;
  }

  async metaGetOrInit(key: string, initial: string): Promise<string> {
    // A single statement: insert if missing and return the stored value.
    const rows = await this.db.select<{ value: string }[]>(
      `INSERT INTO meta (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = value
       RETURNING value`,
      [key, initial],
    );
    return rows[0].value;
  }

  async metaGet(key: string): Promise<string | null> {
    const rows = await this.db.select<{ value: string }[]>("SELECT value FROM meta WHERE key = $1", [key]);
    return rows[0]?.value ?? null;
  }

  async metaSet(key: string, value: string): Promise<void> {
    await this.db.execute(
      `INSERT INTO meta (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      [key, value],
    );
  }

  async syncedFiles(): Promise<Set<string>> {
    const rows = await this.db.select<{ name: string }[]>("SELECT name FROM sync_files");
    return new Set(rows.map((r) => r.name));
  }

  async markFileSynced(name: string): Promise<void> {
    await this.db.execute("INSERT OR IGNORE INTO sync_files (name) VALUES ($1)", [name]);
  }

  async clearSyncState(): Promise<void> {
    // Two statements without a shared transaction: each is repeatable, and a partial reset only
    // causes events to be transferred again.
    await this.db.execute("DELETE FROM sync_files");
    await this.db.execute("DELETE FROM meta WHERE key LIKE 'sync\\_%' ESCAPE '\\'");
  }
}
