import { describe, expect, it } from "vitest";
import { createEvent, type AnyEvent } from "../domain/events";
import { BACKUP_FORMAT, BackupError, backupFileName, backupTimeFromName, parseBackup, serializeBackup } from "./format";

const DEVICE = "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b";

function event(): AnyEvent {
  return createEvent("quest.created", "q1", { title: "Tax", difficulty: "normal", attribute: "mind" }, {
    wall: 1_700_000_000_000,
    counter: 0,
    node: DEVICE,
  });
}

function code(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return e instanceof BackupError ? e.code : "other";
  }
  return undefined;
}

describe("backup content", () => {
  it("round-trips events and metadata", () => {
    const e = event();
    const text = serializeBackup([e], new Date("2026-12-27T01:35:00Z"), "0.1.0");
    const backup = parseBackup(text);
    expect(backup).toEqual({ format: BACKUP_FORMAT, createdAt: "2026-12-27T01:35:00.000Z", appVersion: "0.1.0", events: [e] });
  });

  it("rejects text that is not a backup", () => {
    expect(code(() => parseBackup("not json"))).toBe("BACKUP_INVALID");
    expect(code(() => parseBackup("[]"))).toBe("BACKUP_INVALID");
    expect(code(() => parseBackup(JSON.stringify({ format: 1, createdAt: "x", appVersion: "0.1.0", events: [] })))).toBe(
      "BACKUP_INVALID",
    );
  });

  it("reports a newer format separately", () => {
    const text = JSON.stringify({ format: BACKUP_FORMAT + 1, createdAt: "2026-12-27T01:35:00Z", appVersion: "9", events: [] });
    expect(code(() => parseBackup(text))).toBe("BACKUP_NEWER_FORMAT");
  });

  it("rejects the whole backup if one event is malformed", () => {
    const good = event();
    const forged = { ...event(), device: "someone-else" };
    const text = JSON.stringify({ format: 1, createdAt: "2026-12-27T01:35:00Z", appVersion: "0.1.0", events: [good, forged] });
    expect(code(() => parseBackup(text))).toBe("BACKUP_INVALID");
  });
});

describe("backup file names", () => {
  it("encode the creation time in UTC", () => {
    const t = new Date("2026-12-27T01:35:09Z");
    expect(backupFileName(t)).toBe("dojoday-20261227T013509Z.backup");
    expect(backupTimeFromName(backupFileName(t))).toEqual(t);
  });

  it("ignore other files and impossible dates", () => {
    expect(backupTimeFromName("notes.txt")).toBeNull();
    expect(backupTimeFromName("dojoday-20261327T013509Z.backup")).toBeNull();
    expect(backupTimeFromName("dojoday-20260230T013509Z.backup")).toBeNull();
  });
});
