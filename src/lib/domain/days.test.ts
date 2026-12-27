import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysBetween, isDay, ritualDay } from "./days";

describe("ritual day", () => {
  it("starts at 3 a.m. local time", () => {
    expect(ritualDay(new Date(2026, 11, 26, 2, 59))).toBe("2026-12-25");
    expect(ritualDay(new Date(2026, 11, 26, 3, 0))).toBe("2026-12-26");
    expect(ritualDay(new Date(2026, 11, 26, 23, 59))).toBe("2026-12-26");
  });

  it("switches to the previous day shortly after midnight at the start of the year", () => {
    expect(ritualDay(new Date(2027, 0, 1, 0, 30))).toBe("2026-12-31");
  });
});

describe("calculating with days", () => {
  it("counts distances, also across a daylight saving change", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-12-26", "2026-12-20")).toBe(-6);
  });

  it("adds days", () => {
    expect(addDays("2026-12-26", 7)).toBe("2027-01-02");
  });

  it("adds months and clamps to the last day of the month", () => {
    expect(addMonths("2026-01-15", 1)).toBe("2026-02-15");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-10", 1)).toBe("2027-01-10");
  });

  it("recognizes valid days", () => {
    expect(isDay("2026-12-26")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("26.12.2026")).toBe(false);
  });
});
