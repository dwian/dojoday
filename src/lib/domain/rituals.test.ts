import { describe, expect, it } from "vitest";
import { addDays } from "./days";
import { createEvent, type AnyEvent, type EventPayloads, type EventType } from "./events";
import { projectGame } from "./game";
import { initialHlc, receive, tick, parseHlc, type Hlc } from "./hlc";
import { ritualStatus } from "./rituals";

/** Simulated device; by default each execution is two minutes after the previous one. */
class Device {
  clock: Hlc;
  now = Date.UTC(2027, 0, 4, 8, 0);
  constructor(id: string) {
    this.clock = initialHlc(id);
  }
  emit<T extends EventType>(type: T, entity: string, data: EventPayloads[T]): AnyEvent {
    this.clock = tick(this.clock, this.now);
    return createEvent(type, entity, data, this.clock) as AnyEvent;
  }
  /** Execution on a ritual day; `gapMs` is the gap to this device's previous action. */
  perform(entity: string, day: string, gapMs = 120_000): AnyEvent {
    this.now += gapMs;
    return this.emit("ritual.performed", entity, { day });
  }
  sync(events: AnyEvent[]) {
    for (const e of events) this.clock = receive(this.clock, parseHlc(e.hlc), this.now);
  }
}

const R = "ritual-1";
const D0 = "2027-01-04"; // Monday
const day = (n: number) => addDays(D0, n);

function daily(d: Device, timesPerDay = 1) {
  return d.emit("ritual.created", R, { title: "Water", difficulty: "normal", attribute: "body", frequency: "daily", timesPerDay });
}

function weekly(d: Device) {
  return d.emit("ritual.created", R, { title: "Vacuum", difficulty: "normal", attribute: "craft", frequency: "weekly" });
}

const ritual = (events: AnyEvent[]) => projectGame(events).rituals.get(R)!;

describe("daily rituals", () => {
  it("grant XP with streak bonus per fulfilled day", () => {
    const a = new Device("a");
    const events = [daily(a), a.perform(R, day(0)), a.perform(R, day(1))];
    const state = projectGame(events);
    expect(state.rituals.get(R)!.streak).toBe(2);
    expect(state.totalXp).toBe(22 + 23); // 20 × 1.1 = 22 and 20 × (1 + √2 × 0.1) = 22.83 → 23
    expect(state.attributeXp.body).toBe(45);
  });

  it("restart the streak when a day is missed", () => {
    const a = new Device("a");
    const r = ritual([daily(a), a.perform(R, day(0)), a.perform(R, day(1)), a.perform(R, day(3))]);
    expect(r.streak).toBe(1);
    expect(r.bestStreak).toBe(2);
  });

  it("do not count a second completion on the same day", () => {
    const a = new Device("a");
    const state = projectGame([daily(a), a.perform(R, day(0)), a.perform(R, day(0))]);
    expect(state.totalXp).toBe(22);
  });

  it("grant XP only once the daily target is met when several times a day", () => {
    const a = new Device("a");
    const created = daily(a, 3);
    const two = [created, a.perform(R, day(0)), a.perform(R, day(0))];
    expect(projectGame(two).totalXp).toBe(0);
    expect(ritual(two).countInPeriod).toBe(2);
    const three = [...two, a.perform(R, day(0))];
    expect(projectGame(three).totalXp).toBe(22);
    const four = [...three, a.perform(R, day(0))];
    expect(projectGame(four).totalXp).toBe(22);
  });

  it("do not count a performance within 60 seconds of the last one", () => {
    const a = new Device("a");
    const r = ritual([daily(a, 2), a.perform(R, day(0)), a.perform(R, day(0), 30_000)]);
    expect(r.countInPeriod).toBe(1);
  });

  it("grant XP only once if two devices complete on the same day", () => {
    const a = new Device("a");
    const b = new Device("b");
    const created = daily(a);
    b.sync([created]);
    b.now = a.now;
    const ea = a.perform(R, day(0));
    const eb = b.perform(R, day(0), 10 * 60_000);
    expect(projectGame([created, ea, eb]).totalXp).toBe(22);
  });

  it("do not count in the trash", () => {
    const a = new Device("a");
    const state = projectGame([daily(a), a.emit("ritual.deleted", R, {}), a.perform(R, day(0))]);
    expect(state.totalXp).toBe(0);
  });
});

describe("weekly rituals", () => {
  // D0 is a Monday: day(0..6) is the first week, day(7..13) the second.
  it("grant XP once per calendar week", () => {
    const a = new Device("a");
    const events: AnyEvent[] = [weekly(a)];
    const steps: [number, number, number][] = [
      // [day, expected streak, expected total XP]
      [0, 1, 22], // Monday: XP, streak 1
      [3, 1, 22], // same week: target already met
      [13, 2, 45], // Sunday of the next week: XP, streak 2 (+23)
      [14, 3, 68], // Monday after: next week, streak 3 (+23)
      [28, 1, 90], // a week without execution: streak restarts (+22)
    ];
    for (const [n, streak, total] of steps) {
      events.push(a.perform(R, day(n)));
      const state = projectGame(events);
      expect(state.rituals.get(R)!.streak, `Tag ${n}`).toBe(streak);
      expect(state.totalXp, `Tag ${n}`).toBe(total);
    }
  });

  it("grant XP only once the weekly target is met", () => {
    const a = new Device("a");
    const created = a.emit("ritual.created", R, {
      title: "Gym",
      difficulty: "normal",
      attribute: "body",
      frequency: "weekly",
      timesPerPeriod: 3,
    });
    const events = [created, a.perform(R, day(0)), a.perform(R, day(2))];
    expect(projectGame(events).totalXp).toBe(0);
    events.push(a.perform(R, day(4)));
    expect(projectGame(events).totalXp).toBe(22);
    events.push(a.perform(R, day(5)));
    expect(projectGame(events).totalXp).toBe(22); // more than the target earns nothing
  });

  it("count only one execution per day", () => {
    const a = new Device("a");
    const created = a.emit("ritual.created", R, {
      title: "Gym",
      difficulty: "normal",
      attribute: "body",
      frequency: "weekly",
      timesPerPeriod: 2,
    });
    const r = ritual([created, a.perform(R, day(0)), a.perform(R, day(0), 3_600_000)]);
    expect(r.countInPeriod).toBe(1);
    expect(r.streak).toBe(0);
  });

  it("clamp the target to the largest option", () => {
    const a = new Device("a");
    const created = a.emit("ritual.created", R, {
      title: "Gym",
      difficulty: "normal",
      attribute: "body",
      frequency: "weekly",
      timesPerPeriod: 99,
    });
    expect(ritual([created]).target).toBe(5);
  });
});

describe("monthly rituals", () => {
  const monthly = (d: Device, timesPerPeriod?: number) =>
    d.emit("ritual.created", R, {
      title: "Invoice",
      difficulty: "normal",
      attribute: "knowledge",
      frequency: "monthly",
      ...(timesPerPeriod ? { timesPerPeriod } : {}),
    });

  it("keep the streak from the last day of one month to the first of the next", () => {
    const a = new Device("a");
    const r = ritual([monthly(a), a.perform(R, "2027-01-31"), a.perform(R, "2027-02-01")]);
    expect(r.streak).toBe(2);
  });

  it("break when a calendar month passes without the target", () => {
    const a = new Device("a");
    expect(ritual([monthly(a), a.perform(R, "2027-01-01"), a.perform(R, "2027-03-31")]).streak).toBe(1);
  });

  it("grant XP for twice a month only after the second execution", () => {
    const a = new Device("a");
    const events = [monthly(a, 2), a.perform(R, "2027-01-03")];
    expect(projectGame(events).totalXp).toBe(0);
    events.push(a.perform(R, "2027-01-20"));
    expect(projectGame(events).totalXp).toBe(22);
    events.push(a.perform(R, "2027-02-28")); // one of two in February: not met
    expect(projectGame(events).totalXp).toBe(22);
  });
});

describe("yearly rituals", () => {
  const yearly = (d: Device, timesPerPeriod?: number) =>
    d.emit("ritual.created", R, {
      title: "Dentist",
      difficulty: "normal",
      attribute: "body",
      frequency: "yearly",
      ...(timesPerPeriod ? { timesPerPeriod } : {}),
    });

  it("keep the streak from December 31 to January 1", () => {
    const a = new Device("a");
    expect(ritual([yearly(a), a.perform(R, "2027-12-31"), a.perform(R, "2028-01-01")]).streak).toBe(2);
  });

  it("break when a calendar year passes without the target", () => {
    const a = new Device("a");
    expect(ritual([yearly(a), a.perform(R, "2027-01-01"), a.perform(R, "2029-12-31")]).streak).toBe(1);
  });

  it("grant XP once the yearly target is met and allow up to 30", () => {
    const a = new Device("a");
    const events = [yearly(a, 2), a.perform(R, "2027-03-01")];
    expect(projectGame(events).totalXp).toBe(0);
    events.push(a.perform(R, "2027-09-01"));
    expect(projectGame(events).totalXp).toBe(22);
    const b = new Device("b");
    expect(ritual([yearly(b, 99)]).target).toBe(30);
  });

  it("name December 31 as deadline", () => {
    const a = new Device("a");
    expect(ritualStatus(ritual([yearly(a, 2)]), "2027-05-10").dueBy).toBe("2027-12-31");
  });
});

describe("rituals and attributes", () => {
  it("count towards the streak with a locked attribute but grant no XP", () => {
    const a = new Device("a");
    const events: AnyEvent[] = [];
    for (let i = 0; i < 10; i++) {
      events.push(
        a.emit("quest.created", `q${i}`, { title: "q", difficulty: "legendary", attribute: "body" }),
        a.emit("quest.completed", `q${i}`, {}),
      );
    }
    events.push(daily(a), a.perform(R, day(0)));
    const state = projectGame(events);
    expect(state.rituals.get(R)!.streak).toBe(1);
    expect(state.rituals.get(R)!.xp).toBe(0);
    expect(state.attributeXp.body).toBe(2500);
  });

  it("credit later repetitions to the changed attribute", () => {
    const a = new Device("a");
    const state = projectGame([
      daily(a),
      a.perform(R, day(0)),
      a.emit("ritual.updated", R, { attribute: "mind" }),
      a.perform(R, day(1)),
    ]);
    expect(state.attributeXp.body).toBe(22);
    expect(state.attributeXp.mind).toBe(23);
  });
});

describe("status display", () => {
  it("shows the daily streak as broken if nothing was done yesterday", () => {
    const a = new Device("a");
    const r = ritual([daily(a), a.perform(R, day(0)), a.perform(R, day(1))]);
    expect(ritualStatus(r, day(1)).streak).toBe(2);
    expect(ritualStatus(r, day(1)).complete).toBe(true);
    expect(ritualStatus(r, day(2)).streak).toBe(2); // still time today
    expect(ritualStatus(r, day(3)).streak).toBe(0);
  });

  it("names the end of the week as deadline and blocks a second execution on the same day", () => {
    const a = new Device("a");
    const created = a.emit("ritual.created", R, {
      title: "Gym",
      difficulty: "normal",
      attribute: "body",
      frequency: "weekly",
      timesPerPeriod: 2,
    });
    const r = ritual([created, a.perform(R, day(2))]);
    expect(ritualStatus(r, day(2))).toMatchObject({ done: 1, complete: false, performedToday: true, dueBy: day(6) });
    expect(ritualStatus(r, day(3))).toMatchObject({ done: 1, performedToday: false });
    expect(ritualStatus(r, day(7))).toMatchObject({ done: 0, dueBy: day(13), streak: 0 });
  });
});
