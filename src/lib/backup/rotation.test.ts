import { describe, expect, it } from "vitest";
import { backupFileName } from "./format";
import { backupDue, backupsToDelete } from "./rotation";

/** Local time, so the tests do not depend on the time zone of the machine. */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
const name = (y: number, m: number, d: number, h = 12) => backupFileName(at(y, m, d, h));

describe("backupDue", () => {
  it("is due without a previous backup", () => {
    expect(backupDue(null, "daily", at(2026, 1, 5))).toBe(true);
  });

  it("daily: once per calendar day", () => {
    expect(backupDue(at(2026, 1, 5, 8), "daily", at(2026, 1, 5, 23))).toBe(false);
    expect(backupDue(at(2026, 1, 5, 23), "daily", at(2026, 1, 6, 1))).toBe(true);
  });

  it("weekly: seven days after the last backup", () => {
    expect(backupDue(at(2026, 1, 5), "weekly", at(2026, 1, 11, 23))).toBe(false);
    expect(backupDue(at(2026, 1, 5), "weekly", at(2026, 1, 12))).toBe(true);
  });

  it("is due if the last backup lies in the future", () => {
    expect(backupDue(at(2026, 3, 1), "weekly", at(2026, 1, 5))).toBe(true);
  });
});

describe("backupsToDelete", () => {
  // Monday 5 to Wednesday 14 January 2026, one backup per day
  const tenDays = Array.from({ length: 10 }, (_, i) => name(2026, 1, 5 + i));

  it("keeps only the newest backup of a day", () => {
    expect(backupsToDelete([name(2026, 1, 5, 8), name(2026, 1, 5, 20)], "daily")).toEqual([name(2026, 1, 5, 8)]);
  });

  it("daily: keeps seven days plus the newest of each week and month", () => {
    // Days 8 to 14; 11 January is the newest of the previous week and already kept.
    expect(backupsToDelete(tenDays, "daily").sort()).toEqual([name(2026, 1, 5), name(2026, 1, 6), name(2026, 1, 7)]);
  });

  it("weekly: keeps the newest of each week and month only", () => {
    const kept = tenDays.filter((n) => !backupsToDelete(tenDays, "weekly").includes(n));
    expect(kept.sort()).toEqual([name(2026, 1, 11), name(2026, 1, 14)]);
  });

  it("keeps six months with the weekly cycle", () => {
    const monthly = Array.from({ length: 10 }, (_, i) => name(2026, 1 + i, 15));
    // Four weeks (July to October) and six months (May to October)
    expect(backupsToDelete(monthly, "weekly").sort()).toEqual(monthly.slice(0, 4));
    // The daily tier counts days that have a backup, so seven are kept (April to October).
    expect(backupsToDelete(monthly, "daily").sort()).toEqual(monthly.slice(0, 3));
  });

  it("never deletes other files", () => {
    expect(backupsToDelete(["keyfile.json", "notes.backup", ...tenDays], "weekly")).not.toContain("keyfile.json");
    expect(backupsToDelete(["notes.backup"], "daily")).toEqual([]);
  });
});
