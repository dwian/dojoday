import { describe, expect, it } from "vitest";
import { createEvent, type AnyEvent, type EventPayloads, type EventType, type SupervisionWindow } from "./events";
import { initialHlc, tick, type Hlc } from "./hlc";
import { lastWindowEnds, rewardsLocked } from "./supervisionLock";

/** Every day 08:00–08:30 */
const DAILY: SupervisionWindow[] = [{ days: [0, 1, 2, 3, 4, 5, 6], start: "08:00", minutes: 30 }];
const at = (day: number, hh: number, mm = 0) => new Date(2027, 0, day, hh, mm);

function device() {
  let clock: Hlc = initialHlc("a");
  const events: AnyEvent[] = [];
  return {
    events,
    emitAt<T extends EventType>(when: Date, type: T, entity: string, data: EventPayloads[T]) {
      clock = tick(clock, when.getTime());
      events.push(createEvent(type, entity, data, clock) as AnyEvent);
    },
  };
}

describe("lastWindowEnds", () => {
  it("lists the newest ends first, only after `since`", () => {
    const ends = lastWindowEnds(DAILY, at(9, 0).getTime(), at(12, 9), 5);
    expect(ends).toEqual([at(12, 8, 30), at(11, 8, 30), at(10, 8, 30), at(9, 8, 30)].map((d) => d.getTime()));
  });
});

describe("rewardsLocked", () => {
  const since = at(1, 0).getTime();

  it("locks after three missed supervisions in a row", () => {
    const d = device();
    d.emitAt(at(1, 12), "quest.created", "q", { title: "Tax", difficulty: "easy", due: "2027-01-02" });
    // Overdue from Jan 3; the windows of Jan 3, 4 and 5 are missed
    expect(rewardsLocked(d.events, DAILY, since, at(4, 12))).toBe(false);
    expect(rewardsLocked(d.events, DAILY, since, at(5, 12))).toBe(true);
  });

  it("is lifted by a moment without overdue quests, also outside the windows", () => {
    const d = device();
    d.emitAt(at(1, 12), "quest.created", "q", { title: "Tax", difficulty: "easy", due: "2027-01-02" });
    d.emitAt(at(5, 20), "quest.updated", "q", { due: "2027-01-10" });
    expect(rewardsLocked(d.events, DAILY, since, at(5, 21))).toBe(false);
  });

  it("starts counting again after a supervision done between missed ones", () => {
    const d = device();
    d.emitAt(at(1, 12), "quest.created", "q", { title: "Tax", difficulty: "easy", due: "2027-01-02" });
    d.emitAt(at(4, 20), "quest.completed", "q", {}); // done after two missed windows
    d.emitAt(at(4, 21), "quest.created", "r", { title: "Mail", difficulty: "easy", due: "2027-01-04" });
    // Overdue again from Jan 5: windows of Jan 5 and 6 missed, Jan 7 makes three
    expect(rewardsLocked(d.events, DAILY, since, at(6, 12))).toBe(false);
    expect(rewardsLocked(d.events, DAILY, since, at(7, 12))).toBe(true);
  });

  it("does not count windows before the supervision was switched on", () => {
    const d = device();
    d.emitAt(at(1, 12), "quest.created", "q", { title: "Tax", difficulty: "easy", due: "2027-01-02" });
    expect(rewardsLocked(d.events, DAILY, at(4, 9).getTime(), at(6, 12))).toBe(false);
  });
});
