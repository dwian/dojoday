/**
 * When to back up and which backups to delete (docs/de/Funktionen/Datensicherung.md). Retention
 * keeps the newest backup of each of the most recent days, weeks and months that have one, like
 * `restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 6`. Periods use local time.
 */

import { backupTimeFromName } from "./format";

export type BackupCycle = "daily" | "weekly";

export const KEEP_DAILY = 7;
export const KEEP_WEEKLY = 4;
export const KEEP_MONTHLY = 6;

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** ISO 8601 week: weeks start on Monday, week 1 contains the year's first Thursday. */
function weekKey(d: Date): string {
  const thursday = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const jan1 = new Date(thursday.getFullYear(), 0, 1);
  const week = 1 + Math.floor(Math.round((thursday.getTime() - jan1.getTime()) / DAY_MS) / 7);
  return `${thursday.getFullYear()}-W${week}`;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}`;
}

/**
 * Daily: once per calendar day. Weekly: seven days after the last backup. A last backup in the
 * future (clock set back) also counts as due, so a wrong clock cannot stop backups.
 */
export function backupDue(last: Date | null, cycle: BackupCycle, now: Date): boolean {
  if (last === null || last.getTime() > now.getTime()) return true;
  if (cycle === "daily") return dayKey(last) !== dayKey(now);
  return now.getTime() - last.getTime() >= 7 * DAY_MS;
}

/**
 * File names to delete after a successful backup. Files that are not backups are never
 * returned, and the newest backup is always kept.
 */
export function backupsToDelete(names: readonly string[], cycle: BackupCycle): string[] {
  const dated = names
    .map((name) => ({ name, time: backupTimeFromName(name) }))
    .filter((b): b is { name: string; time: Date } => b.time !== null)
    .sort((a, b) => b.time.getTime() - a.time.getTime());

  const keep = new Set<string>();
  const tier = (key: (d: Date) => string, count: number) => {
    const periods = new Set<string>();
    for (const b of dated) {
      const k = key(b.time);
      if (periods.has(k)) continue;
      if (periods.size === count) break;
      periods.add(k);
      keep.add(b.name);
    }
  };
  if (cycle === "daily") tier(dayKey, KEEP_DAILY);
  tier(weekKey, KEEP_WEEKLY);
  tier(monthKey, KEEP_MONTHLY);

  return dated.filter((b) => !keep.has(b.name)).map((b) => b.name);
}
