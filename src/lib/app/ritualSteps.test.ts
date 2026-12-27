import { describe, expect, it } from "vitest";
import { AppService } from "./appService";
import { InMemoryEventStore } from "../storage/eventStore";
import { checkedToday, ritualStatus } from "../domain/rituals";
import { projectGame } from "../domain/game";
import { createEvent, type AnyEvent, type EventPayloads, type EventType } from "../domain/events";
import { initialHlc, tick, type Hlc } from "../domain/hlc";

const MIN = 60_000;
/** 2027-01-10, 12:00 local time */
const START = new Date(2027, 0, 10, 12).getTime();

async function setup(timesPerDay = 1) {
  let now = START;
  const s = await AppService.open(new InMemoryEventStore(), () => now);
  const id = (await s.createRitual({
    title: "Morning routine",
    difficulty: "normal",
    frequency: "daily",
    timesPerDay,
    steps: ["Teeth", " Stretching ", "", "Day plan"],
  }))!;
  const steps = () => s.state().rituals.get(id)!.steps;
  const advance = (ms: number) => (now += ms);
  return { s, id, steps, advance, today: () => s.today() };
}

describe("ritual steps", () => {
  it("creates steps and skips empty ones", async () => {
    const { steps } = await setup();
    expect(steps().map((x) => x.title)).toEqual(["Teeth", "Stretching", "Day plan"]);
  });

  it("counts the performance only with the last check, in any order", async () => {
    const { s, id, steps, today } = await setup();
    const [a, b, c] = steps();
    await s.checkStep(id, c.id, true);
    await s.checkStep(id, a.id, true);
    expect(s.state().totalXp).toBe(0);
    expect(checkedToday(s.state().rituals.get(id)!, today()).size).toBe(2);
    await s.checkStep(id, b.id, true);
    const r = s.state().rituals.get(id)!;
    expect(s.state().totalXp).toBeGreaterThan(0);
    expect(ritualStatus(r, today()).completeToday).toBe(true);
    expect(checkedToday(r, today()).size).toBe(0);
  });

  it("takes a check back", async () => {
    const { s, id, steps, today } = await setup();
    const [a] = steps();
    await s.checkStep(id, a.id, true);
    await s.checkStep(id, a.id, false);
    expect(checkedToday(s.state().rituals.get(id)!, today()).size).toBe(0);
  });

  it("starts over after each performance for rituals several times a day", async () => {
    const { s, id, steps, advance, today } = await setup(2);
    for (const x of steps()) await s.checkStep(id, x.id, true);
    expect(ritualStatus(s.state().rituals.get(id)!, today())).toMatchObject({ doneToday: 1, completeToday: false });
    advance(MIN);
    for (const x of steps()) await s.checkStep(id, x.id, true);
    expect(ritualStatus(s.state().rituals.get(id)!, today())).toMatchObject({ doneToday: 2, completeToday: true });
  });

  it("clears the checklist on the next day", async () => {
    const { s, id, steps, advance, today } = await setup();
    await s.checkStep(id, steps()[0].id, true);
    advance(24 * 60 * MIN);
    expect(checkedToday(s.state().rituals.get(id)!, today()).size).toBe(0);
  });

  it("edits steps and keeps checks of unchanged ones", async () => {
    const { s, id, steps, today } = await setup();
    const [a, b, c] = steps();
    await s.checkStep(id, a.id, true);
    await s.checkStep(id, b.id, true);
    await s.setRitualSteps(id, [
      { id: a.id, title: "Brush teeth" },
      { id: c.id, title: "Day plan" },
      { title: "Drink water" },
    ]);
    const r = s.state().rituals.get(id)!;
    expect(r.steps.map((x) => x.title)).toEqual(["Brush teeth", "Day plan", "Drink water"]);
    expect([...checkedToday(r, today())]).toEqual([a.id]); // b was removed
  });
});

describe("steps and sync", () => {
  function device(id: string, start: number) {
    let clock: Hlc = initialHlc(id);
    let now = start;
    return <T extends EventType>(type: T, entity: string, data: EventPayloads[T]): AnyEvent => {
      now += 1000;
      clock = tick(clock, now);
      return createEvent(type, entity, data, clock) as AnyEvent;
    };
  }

  it("continues on one device a checklist started on the other", () => {
    const a = device("a", START);
    const b = device("b", START + 10_000);
    const day = "2027-01-10";
    const events = [
      a("ritual.created", "R", {
        title: "R",
        difficulty: "easy",
        attribute: "body",
        frequency: "daily",
        steps: [
          { id: "s1", title: "One" },
          { id: "s2", title: "Two" },
        ],
      }),
      a("ritual.stepChecked", "R", { id: "s1", day, checked: true }),
      b("ritual.stepChecked", "R", { id: "s2", day, checked: true }),
      b("ritual.performed", "R", { day }),
      // Checks after the execution belong to the next one
      b("ritual.stepChecked", "R", { id: "s1", day, checked: true }),
    ];
    const r = projectGame(events).rituals.get("R")!;
    expect(r.streak).toBe(1);
    expect([...checkedToday(r, day)]).toEqual(["s1"]);
  });
});
