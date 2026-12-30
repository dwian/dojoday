/**
 * Content of a backup file before compression and encryption (docs/de/Funktionen/Datensicherung.md):
 * all events as JSON. Device-specific data (device ID, sync state, credentials) is not included.
 */

import { isEventShape, type AnyEvent } from "../domain/events";

/** Format version of the backup content. */
export const BACKUP_FORMAT = 1;

export interface Backup {
  format: number;
  /** ISO 8601 in UTC */
  createdAt: string;
  appVersion: string;
  events: AnyEvent[];
}

export type BackupErrorCode = "BACKUP_INVALID" | "BACKUP_NEWER_FORMAT";

export class BackupError extends Error {
  constructor(
    readonly code: BackupErrorCode,
    detail: string,
  ) {
    super(`${code}: ${detail}`);
  }
}

/** Expects all stored events, including those that need a newer app version. */
export function serializeBackup(events: readonly AnyEvent[], createdAt: Date, appVersion: string): string {
  const backup: Backup = { format: BACKUP_FORMAT, createdAt: createdAt.toISOString(), appVersion, events: [...events] };
  return JSON.stringify(backup);
}

/** Rejects the whole backup if a single event is malformed: a partial restore would hide data loss. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new BackupError("BACKUP_INVALID", `not JSON: ${String(e)}`);
  }
  if (typeof raw !== "object" || raw === null) throw new BackupError("BACKUP_INVALID", "not an object");
  const r = raw as Record<string, unknown>;
  if (typeof r.format !== "number") throw new BackupError("BACKUP_INVALID", "format missing");
  if (r.format > BACKUP_FORMAT) throw new BackupError("BACKUP_NEWER_FORMAT", `format ${r.format}`);
  if (typeof r.createdAt !== "string" || Number.isNaN(Date.parse(r.createdAt))) {
    throw new BackupError("BACKUP_INVALID", "createdAt missing");
  }
  if (typeof r.appVersion !== "string") throw new BackupError("BACKUP_INVALID", "appVersion missing");
  if (!Array.isArray(r.events)) throw new BackupError("BACKUP_INVALID", "events missing");
  const bad = r.events.findIndex((e) => !isEventShape(e));
  if (bad >= 0) throw new BackupError("BACKUP_INVALID", `event ${bad} malformed`);
  return { format: r.format, createdAt: r.createdAt, appVersion: r.appVersion, events: r.events as AnyEvent[] };
}

const NAME_PATTERN = /^dojoday-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\.backup$/;

/** UTC in the name keeps the names sortable and unambiguous across time zones. */
export function backupFileName(createdAt: Date): string {
  const iso = createdAt.toISOString(); // 2026-12-27T01:35:00.000Z
  return `dojoday-${iso.slice(0, 19).replace(/[-:]/g, "")}Z.backup`;
}

/** Creation time from a backup file name, or null for other files. */
export function backupTimeFromName(name: string): Date | null {
  const m = NAME_PATTERN.exec(name);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  // Rejects impossible dates such as month 13, which Date.UTC would roll over.
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? date : null;
}
