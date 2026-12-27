import { describe, expect, it } from "vitest";
import type { Quest } from "./quests";
import { addInterval, calendarDue, occurrenceIndex, pendingOccurrences, type RecurringTemplate } from "./recurring";

const tpl = (over: Partial<RecurringTemplate> = {}): RecurringTemplate => ({
  id: "T",
  title: "Winterize the patio",
  difficulty: "normal",
  attribute: "craft",
  every: 1,
  unit: "year",
  anchor: "calendar",
  start: "2027-10-15",
  ended: false,
  floor: 0,
  skipped: [],
  first: null,
  ...over,
});

const quest = (id: string, over: Partial<Quest> = {}) =>
  ({ id, template: "T", completedAt: null, deleted: false, ...over }) as unknown as Quest;

const map = (...qs: Quest[]) => new Map(qs.map((q) => [q.id, q]));
const noDay = () => null;

describe("rhythm", () => {
  it("adds days, weeks, months and years", () => {
    expect(addInterval("2027-01-31", 2, "day")).toBe("2027-02-02");
    expect(addInterval("2027-01-31", 2, "week")).toBe("2027-02-14");
    expect(addInterval("2027-01-31", 1, "month")).toBe("2027-02-28");
    expect(addInterval("2028-02-29", 1, "year")).toBe("2029-02-28");
  });

  it("computes calendar dates from the first date (the 31st stays the 31st where possible)", () => {
    const t = tpl({ unit: "month", start: "2027-01-31T09:00" });
    expect(calendarDue(t, 1)).toBe("2027-01-31T09:00");
    expect(calendarDue(t, 2)).toBe("2027-02-28T09:00");
    expect(calendarDue(t, 3)).toBe("2027-03-31T09:00");
  });

  it("takes the last day of the month for monthly from the 29th", () => {
    const t = tpl({ unit: "month", start: "2027-01-29" });
    expect(calendarDue(t, 1)).toBe("2027-01-29"); // the entered first date is kept
    expect(calendarDue(t, 2)).toBe("2027-02-28");
    expect(calendarDue(t, 3)).toBe("2027-03-31");
    expect(calendarDue(t, 4)).toBe("2027-04-30");
  });

  it("reads the number of an occurrence from its ID", () => {
    expect(occurrenceIndex("T:3", "T")).toBe(3);
    expect(occurrenceIndex("T:x", "T")).toBeNull();
    expect(occurrenceIndex("U:3", "T")).toBeNull();
  });
});

describe("occurrences to create", () => {
  it("creates the first one at the start date without occurrences", () => {
    const [p] = pendingOccurrences([tpl()], map(), "2027-01-01", noDay);
    expect(p).toMatchObject({ id: "T:1", due: "2027-10-15", template: "T", attribute: "craft" });
  });

  it("creates no new one while one is open", () => {
    expect(pendingOccurrences([tpl()], map(quest("T:1")), "2028-01-01", noDay)).toEqual([]);
  });

  it("creates the next date after completion with a fixed calendar", () => {
    const done = quest("T:1", { completedAt: "x" });
    const [p] = pendingOccurrences([tpl()], map(done), "2027-10-20", noDay);
    expect(p).toMatchObject({ id: "T:2", due: "2028-10-15" });
  });

  it("skips missed dates with a fixed calendar", () => {
    const done = quest("T:1", { completedAt: "x" });
    const [p] = pendingOccurrences([tpl()], map(done), "2029-05-01", noDay);
    expect(p).toMatchObject({ id: "T:3", due: "2029-10-15" });
  });

  it("counts from the day of completion with 'from completion'", () => {
    const t = tpl({ anchor: "completion", every: 3, unit: "month", start: "2027-01-10" });
    const done = quest("T:1", { completedAt: "x" });
    const [p] = pendingOccurrences([t], map(done), "2027-01-20", () => "2027-01-18");
    expect(p).toMatchObject({ id: "T:2", due: "2027-04-18" });
  });

  it("creates one from today after skipping (deleting) with 'from completion'", () => {
    const t = tpl({ anchor: "completion", every: 2, unit: "week", start: "2027-01-10" });
    const skipped = quest("T:1", { deleted: true });
    const [p] = pendingOccurrences([t], map(skipped), "2027-01-12", noDay);
    expect(p).toMatchObject({ id: "T:2", due: "2027-01-26" });
  });

  it("creates nothing for an ended series", () => {
    expect(pendingOccurrences([tpl({ ended: true })], map(), "2027-01-01", noDay)).toEqual([]);
  });

  it("does not create an existing occurrence again", () => {
    const done = quest("T:1", { completedAt: "x" });
    const existing = quest("T:2", { completedAt: "y" });
    // T:2 completed → T:3 is next; T:2 exists and is not created twice
    const [p] = pendingOccurrences([tpl()], map(done, existing), "2028-11-01", noDay);
    expect(p.id).toBe("T:3");
  });

  it("skips skipped occurrences with a fixed calendar", () => {
    const done = quest("T:1", { completedAt: "x" });
    const [p] = pendingOccurrences([tpl({ skipped: [2, 3] })], map(done), "2027-10-20", noDay);
    expect(p).toMatchObject({ id: "T:4", due: "2030-10-15" });
  });
});
