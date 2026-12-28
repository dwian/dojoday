import { describe, expect, it } from "vitest";
import { de } from "./de";
import { createTranslator } from "./translator";
import { dateParts } from "./when";

const t = createTranslator("de", de, null);
const today = "2027-01-10";
const now = new Date(2027, 0, 10, 12);

describe("dateParts", () => {
  it("names due date and future scheduling, marks overdue ones", () => {
    const parts = dateParts({ due: "2027-01-09", scheduled: "2027-01-11" }, today, t, now);
    expect(parts.map((p) => p.overdue)).toEqual([true, false]);
    expect(parts[1].text).toContain("morgen");
  });

  it("leaves out a scheduling that has been reached", () => {
    expect(dateParts({ due: null, scheduled: "2027-01-10" }, today, t, now)).toEqual([]);
  });

  it("shows a scheduled time today, even after it has passed", () => {
    expect(dateParts({ due: null, scheduled: "2027-01-10T19:00" }, today, t, now)[0].text).toContain("heute 19:00");
    expect(dateParts({ due: null, scheduled: "2027-01-10T08:00" }, today, t, now)[0].text).toContain("heute 08:00");
  });
});
