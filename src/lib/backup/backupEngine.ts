/**
 * One backup run (docs/de/Funktionen/Datensicherung.md), driven by BackupController: write a new
 * backup, then delete old ones by the retention rules.
 */

import type { AnyEvent } from "../domain/events";
import { backupFileName, backupTimeFromName, serializeBackup } from "./format";
import { backupsToDelete, type BackupCycle } from "./rotation";
import type { BackupTarget } from "./transport";

export interface BackupResult {
  name: string;
  deleted: number;
  /** Deleting old backups failed; the new backup exists anyway. */
  rotationError: unknown;
}

export async function runBackup(
  events: readonly AnyEvent[],
  target: BackupTarget,
  now: Date,
  cycle: BackupCycle,
  appVersion: string,
): Promise<BackupResult> {
  const name = backupFileName(now);
  await target.write(name, serializeBackup(events, now, appVersion));
  // Rotation only after a successful write, so a failing target never loses the last backup.
  let deleted = 0;
  try {
    for (const old of backupsToDelete(await target.list(), cycle)) {
      await target.remove(old);
      deleted++;
    }
    return { name, deleted, rotationError: null };
  } catch (e) {
    return { name, deleted, rotationError: e };
  }
}

/** Backup names, newest first; other files are left out. */
export function sortedBackups(names: readonly string[]): string[] {
  return names
    .map((name) => ({ name, time: backupTimeFromName(name) }))
    .filter((b): b is { name: string; time: Date } => b.time !== null)
    .sort((a, b) => b.time.getTime() - a.time.getTime())
    .map((b) => b.name);
}
