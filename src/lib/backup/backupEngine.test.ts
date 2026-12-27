import { describe, expect, it } from "vitest";
import { runBackup, sortedBackups } from "./backupEngine";
import { backupFileName, parseBackup } from "./format";
import { InMemoryBackupTarget } from "./transport";

const at = (d: number) => new Date(2026, 0, d, 12);

describe("runBackup", () => {
  it("writes a backup that can be read back", async () => {
    const target = new InMemoryBackupTarget();
    const result = await runBackup([], target, at(5), "daily", "0.1.0");
    expect(result).toEqual({ name: backupFileName(at(5)), deleted: 0, rotationError: null });
    expect(parseBackup(target.files.get(result.name)!).appVersion).toBe("0.1.0");
  });

  it("deletes old backups after writing", async () => {
    const target = new InMemoryBackupTarget();
    target.files.set(backupFileName(new Date(2026, 0, 5, 8)), "{}");
    target.files.set("notes.txt", "keep");
    const result = await runBackup([], target, new Date(2026, 0, 5, 20), "daily", "0.1.0");
    expect(result.deleted).toBe(1);
    expect([...target.files.keys()].sort()).toEqual([result.name, "notes.txt"].sort());
  });

  it("keeps the new backup if rotation fails", async () => {
    const target = new InMemoryBackupTarget();
    target.list = async () => {
      throw new Error("offline");
    };
    const result = await runBackup([], target, at(5), "daily", "0.1.0");
    expect(target.files.has(result.name)).toBe(true);
    expect(result.rotationError).toBeInstanceOf(Error);
  });

  it("deletes nothing if writing fails", async () => {
    const target = new InMemoryBackupTarget();
    const old = backupFileName(at(1));
    target.files.set(old, "{}");
    target.write = async () => {
      throw new Error("offline");
    };
    await expect(runBackup([], target, at(5), "daily", "0.1.0")).rejects.toThrow("offline");
    expect(target.files.has(old)).toBe(true);
  });
});

describe("sortedBackups", () => {
  it("sorts newest first and leaves out other files", () => {
    expect(sortedBackups([backupFileName(at(1)), "x.txt", backupFileName(at(3))])).toEqual([
      backupFileName(at(3)),
      backupFileName(at(1)),
    ]);
  });
});
