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
    expect(ritual(two).countOnDay).toBe(2);
    const three = [...two, a.perform(R, day(0))];
    expect(projectGame(three).totalXp).toBe(22);
    const four = [...three, a.perform(R, day(0))];
    expect(projectGame(four).totalXp).toBe(22);
  });

  it("do not count a performance within 60 seconds of the last one", () => {
    const a = new Device("a");
    const r = ritual([daily(a, 2), a.perform(R, day(0)), a.perform(R, day(0), 30_000)]);
    expect(r.countOnDay).toBe(1);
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
  it("follow the example from the concept", () => {
    const a = new Device("a");
    const events: AnyEvent[] = [weekly(a)];
    const steps: [number, number, number][] = [
      // [day, expected streak, expected total XP]
      [0, 1, 22], // XP, streak 1
      [3, 1, 22], // too early: no XP, deadline day 10
      [6, 2, 45], // 6 days since day 0: XP, streak 2 (+23)
      [14, 1, 67], // day 13 passed: streak restarts, XP (+22)
    ];
    for (const [n, streak, total] of steps) {
      events.push(a.perform(R, day(n)));
      const state = projectGame(events);
      expect(state.rituals.get(R)!.streak, `Tag ${n}`).toBe(streak);
      expect(state.totalXp, `Tag ${n}`).toBe(total);
    }
  });

  it("keep the streak with a completion exactly on day 7", () => {
    const a = new Device("a");
    const r = ritual([weekly(a), a.perform(R, day(0)), a.perform(R, day(7))]);
    expect(r.streak).toBe(2);
  });

  it("break on day 8 without completion", () => {
    const a = new Device("a");
    const r = ritual([weekly(a), a.perform(R, day(0)), a.perform(R, day(8))]);
    expect(r.streak).toBe(1);
  });

  it("grant XP from day 5, not before", () => {
    const a = new Device("a");
    const base = [weekly(a), a.perform(R, day(0))];
    expect(projectGame([...base, a.perform(R, day(4))]).totalXp).toBe(22);
    const b = new Device("b");
    const base2 = [weekly(b), b.perform(R, day(0))];
    expect(projectGame([...base2, b.perform(R, day(5))]).totalXp).toBe(45);
  });
});

describe("monthly rituals", () => {
  const monthly = (d: Device) =>
    d.emit("ritual.created", R, { title: "Invoice", difficulty: "normal", attribute: "knowledge", frequency: "monthly" });

  it("grant XP from 2/3 of the month length (January: 21 days)", () => {
    const a = new Device("a");
    expect(projectGame([monthly(a), a.perform(R, "2027-01-15"), a.perform(R, "2027-02-04")]).totalXp).toBe(22);
    const b = new Device("b");
    expect(projectGame([monthly(b), b.perform(R, "2027-01-15"), b.perform(R, "2027-02-05")]).totalXp).toBe(45);
  });

  it("break when the same day in the following month has passed", () => {
    const a = new Device("a");
    expect(ritual([monthly(a), a.perform(R, "2027-01-15"), a.perform(R, "2027-02-15")]).streak).toBe(2);
    const b = new Device("b");
    expect(ritual([monthly(b), b.perform(R, "2027-01-15"), b.perform(R, "2027-02-16")]).streak).toBe(1);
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
    expect(ritualStatus(r, day(1)).completeToday).toBe(true);
    expect(ritualStatus(r, day(2)).streak).toBe(2); // still time today
    expect(ritualStatus(r, day(3)).streak).toBe(0);
  });

  it("names deadline and earliest day for XP for weekly rituals", () => {
    const a = new Device("a");
    const r = ritual([weekly(a), a.perform(R, day(0)), a.perform(R, day(3))]);
    const s = ritualStatus(r, day(3));
    expect(s.xpFrom).toBe(day(5));
    expect(s.dueBy).toBe(day(10));
    expect(ritualStatus(r, day(11)).streak).toBe(0);
  });
});
