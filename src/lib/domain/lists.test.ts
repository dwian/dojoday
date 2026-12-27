import { describe, expect, it } from "vitest";
import { completedNewestFirst, openEntries } from "./lists";
import type { Quest } from "./quests";

const q = (id: string, completedAt: string | null, deleted = false) =>
  ({ id, completedAt, deleted }) as unknown as Quest;

describe("completedNewestFirst", () => {
  it("returns only completed, not deleted entries, newest first", () => {
    const list = completedNewestFirst([
      q("old", "000000000001000|000000|a"),
      q("still-open", null),
      q("new", "000000000003000|000000|a"),
      q("deleted", "000000000004000|000000|a", true),
      q("middle", "000000000002000|000000|b"),
    ]);
    expect(list.map((x) => x.id)).toEqual(["new", "middle", "old"]);
  });
});

describe("openEntries", () => {
  const open = (id: string, extra: Partial<Quest> = {}) =>
    ({ id, kind: "quest", completedAt: null, deleted: false, campaign: null, after: null, due: null, scheduled: null, ...extra }) as unknown as Quest;
  const map = (...qs: Quest[]) => new Map(qs.map((x) => [x.id, x]));

  it("sorts by due date, without due date last, and separates quests from JDIs", () => {
    const quests = map(
      open("none"),
      open("late", { due: "2027-03-01" }),
      open("early", { due: "2027-02-01" }),
      open("jdi", { kind: "jdi" }),
      open("done", { completedAt: "000000000001000|000000|a" }),
    );
    expect(openEntries(quests, new Map(), "quest", "2027-01-10", false).visible.map((x) => x.id)).toEqual(["early", "late", "none"]);
    expect(openEntries(quests, new Map(), "jdi", "2027-01-10", false).visible.map((x) => x.id)).toEqual(["jdi"]);
  });

  it("hides scheduled ones until the scheduled day and counts them", () => {
    const quests = map(open("later", { scheduled: "2027-01-20" }), open("today", { scheduled: "2027-01-10" }));
    const r = openEntries(quests, new Map(), "quest", "2027-01-10", true);
    expect(r.visible.map((x) => x.id)).toEqual(["today"]);
    expect(r.hidden).toBe(1);
  });
});
