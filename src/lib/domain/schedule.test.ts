import { describe, expect, it } from "vitest";
import { dueSortKey, isOverdue, isScheduledLater, parseDateTime, relativeDay } from "./schedule";

describe("date with optional time", () => {
  it("reads date and date with time", () => {
    expect(parseDateTime("2027-01-15")).toEqual({ day: "2027-01-15", time: null });
    expect(parseDateTime("2027-01-15T09:30")).toEqual({ day: "2027-01-15", time: "09:30" });
  });

  it("rejects invalid values", () => {
    expect(parseDateTime("2027-02-30")).toBeNull();
    expect(parseDateTime("2027-01-15T24:00")).toBeNull();
    expect(parseDateTime("2027-01-15T9:30")).toBeNull();
    expect(parseDateTime("2027-01-15T09:30Z")).toBeNull();
    expect(parseDateTime(42)).toBeNull();
  });
});

describe("overdue", () => {
  const at = (h: number, m = 0) => new Date(2027, 0, 15, h, m);

  it("without time only after the end of the day", () => {
    expect(isOverdue("2027-01-15", at(23, 59), "2027-01-15")).toBe(false);
    expect(isOverdue("2027-01-15", at(2, 0), "2027-01-15")).toBe(false);
    expect(isOverdue("2027-01-14", at(12), "2027-01-15")).toBe(true);
  });

  it("with time from that moment", () => {
    expect(isOverdue("2027-01-15T12:00", at(11, 59), "2027-01-15")).toBe(false);
    expect(isOverdue("2027-01-15T12:00", at(12, 1), "2027-01-15")).toBe(true);
  });
});

describe("scheduled", () => {
  it("counts as later if the day is after today", () => {
    expect(isScheduledLater("2027-01-16", "2027-01-15")).toBe(true);
    expect(isScheduledLater("2027-01-15T18:00", "2027-01-15")).toBe(false);
    expect(isScheduledLater("2027-01-10", "2027-01-15")).toBe(false);
  });
});

describe("sorting by due date", () => {
  it("earliest first, time before end of day, without due date last", () => {
    const values = [null, "2027-01-16", "2027-01-15", "2027-01-15T09:00", "2027-01-15T18:00"];
    const sorted = [...values].sort((a, b) => (dueSortKey(a) < dueSortKey(b) ? -1 : 1));
    expect(sorted).toEqual(["2027-01-15T09:00", "2027-01-15T18:00", "2027-01-15", "2027-01-16", null]);
  });
});

describe("relative days", () => {
  it("names today and tomorrow", () => {
    expect(relativeDay("2027-01-15", "2027-01-15")).toBe("today");
    expect(relativeDay("2027-01-16", "2027-01-15")).toBe("tomorrow");
    expect(relativeDay("2027-01-17", "2027-01-15")).toBeNull();
    expect(relativeDay("2027-01-14", "2027-01-15")).toBeNull();
  });
});
