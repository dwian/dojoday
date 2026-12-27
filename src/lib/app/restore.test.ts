import { describe, expect, it } from "vitest";
import { AppService } from "./appService";
import { InMemoryEventStore } from "../storage/eventStore";
import { createEvent, GAME_ENTITY, type AnyEvent } from "../domain/events";
import { hlcTime, untilTime, visibleEvents } from "../domain/restore";

const MINUTE = 60_000;
/** 2027-01-10, 12:00 local time */
const START = new Date(2027, 0, 10, 12).getTime();

async function service(store = new InMemoryEventStore()) {
  let now = START;
  const clock = { advance: (ms = MINUTE) => (now += ms) };
  const s = await AppService.open(store, () => now);
  return { s, clock, store };
}

/** Target "now": the newest stored event. */
const point = async (s: AppService) => (await s.backupEvents()).reduce((max, e) => (e.hlc > max ? e.hlc : max), "");

const titles = (s: AppService) =>
  [...s.state().quests.values()]
    .filter((q) => !q.deleted)
    .map((q) => q.title)
    .sort();

describe("time machine", () => {
  it("undoes a reset, including XP and streaks", async () => {
    const { s, clock } = await service();
    const done = (await s.create({ title: "A", difficulty: "hard" }))!;
    await s.complete(done);
    const r = (await s.createRitual({
      title: "Run",
      difficulty: "normal",
      frequency: "daily",
    }))!;
    await s.performRitual(r);
    const before = s.state();
    const target = await point(s);

    clock.advance();
    await s.reset(new Set());
    await s.create({ title: "B", difficulty: "easy" });
    clock.advance();
    await s.travelTo(target);

    const after = s.state();
    expect(titles(s)).toEqual(["A"]);
    expect(after.totalXp).toBe(before.totalXp);
    expect(after.rituals.get(r)?.streak).toBe(1);
  });

  it("counts changes made after the restore again", async () => {
    const { s, clock } = await service();
    await s.create({ title: "A", difficulty: "easy" });
    const target = await point(s);
    clock.advance();
    await s.create({ title: "B", difficulty: "easy" });
    clock.advance();
    await s.travelTo(target);
    clock.advance();
    await s.create({ title: "C", difficulty: "easy" });
    expect(titles(s)).toEqual(["A", "C"]);
  });

  it("ignores a restore that a later restore goes back before", async () => {
    const { s, clock } = await service();
    await s.create({ title: "A", difficulty: "easy" });
    const first = await point(s);
    clock.advance();
    await s.create({ title: "B", difficulty: "easy" });
    const second = await point(s);
    clock.advance();
    await s.travelTo(first);
    expect(titles(s)).toEqual(["A"]);
    clock.advance();
    await s.create({ title: "C", difficulty: "easy" });
    clock.advance();
    // Back to the state with A and B: the first restore lies after it and has no effect.
    await s.travelTo(second);
    expect(titles(s)).toEqual(["A", "B"]);
  });

  it("restores the profile too", async () => {
    const { s, clock } = await service();
    await s.setSalutation("m");
    const target = await point(s);
    clock.advance();
    await s.setSalutation("w");
    clock.advance();
    await s.travelTo(target);
    expect(s.state().profile.salutation).toBe("m");
  });

  it("hides the same events on another device after sync", async () => {
    const a = await service();
    await a.s.create({ title: "A", difficulty: "easy" });
    const target = await point(a.s);
    a.clock.advance();
    await a.s.create({ title: "B", difficulty: "easy" });
    a.clock.advance();
    await a.s.travelTo(target);

    const b = await service();
    await b.s.ingest(await a.s.backupEvents());
    expect(titles(b.s)).toEqual(["A"]);
  });
});

describe("importing a backup after a data loss", () => {
  it("rebuilds the state on a new device", async () => {
    const { s } = await service();
    const q = (await s.create({ title: "A", difficulty: "hard" }))!;
    await s.complete(q);
    const backup = await s.backupEvents();

    const fresh = await service();
    expect(await fresh.s.importBackup(backup)).toBe(backup.length);
    expect(titles(fresh.s)).toEqual(["A"]);
    expect(fresh.s.state().totalXp).toBe(s.state().totalXp);
  });

  it("keeps existing events and adds only missing ones", async () => {
    const { s } = await service();
    await s.create({ title: "A", difficulty: "easy" });
    const backup = await s.backupEvents();
    await s.create({ title: "B", difficulty: "easy" });
    expect(await s.importBackup(backup)).toBe(0);
    expect(titles(s)).toEqual(["A", "B"]);
  });

  it("backs up events of newer app versions with their payload", async () => {
    const { s, store } = await service();
    const newer = { ...createEvent("quest.created", "x", { title: "From the future", difficulty: "easy", attribute: "mind" }, { wall: START, counter: 0, node: s.deviceId }), v: 99 } as AnyEvent;
    await store.append(newer);
    expect(await s.backupEvents()).toContainEqual(newer);
  });
});

describe("journeys", () => {
  it("can go back, return to the future and undo a journey", async () => {
    const { s, clock } = await service();
    await s.create({ title: "A", difficulty: "easy" });
    const day3 = await point(s);
    clock.advance();
    await s.create({ title: "B", difficulty: "easy" });
    clock.advance();
    await s.travelTo(day3);
    clock.advance();
    await s.create({ title: "C", difficulty: "easy" });
    expect(titles(s)).toEqual(["A", "C"]);

    const [first] = s.journeys();
    expect(first).toMatchObject({ until: day3, effective: true });
    // Back before the journey: B returns, C (made after it) disappears.
    expect(titles({ state: () => s.previewTravel(first.before) } as AppService)).toEqual(["A", "B"]);
    clock.advance();
    await s.travelTo(first.before);
    expect(titles(s)).toEqual(["A", "B"]);
    expect(s.journeys().map((j) => j.effective)).toEqual([true, false]);

    // Undoing the second journey returns to the future: C again, B hidden again.
    clock.advance();
    await s.travelTo(s.journeys()[0].before);
    expect(titles(s)).toEqual(["A", "C"]);
  });

  it("does not travel into the future", async () => {
    const { s } = await service();
    await s.create({ title: "A", difficulty: "easy" });
    await s.travelTo(untilTime(START + 3_600_000));
    expect(s.journeys()).toHaveLength(0);
  });

  it("targets a moment by its wall time", async () => {
    const { s, clock } = await service();
    await s.create({ title: "A", difficulty: "easy" });
    clock.advance();
    await s.create({ title: "B", difficulty: "easy" });
    clock.advance();
    await s.travelTo(untilTime(START + MINUTE / 2));
    expect(titles(s)).toEqual(["A"]);
    expect(hlcTime(s.journeys()[0].until)).toBe(START + MINUTE / 2 + 1);
  });
});

describe("visibleEvents", () => {
  it("ignores a restore event without a valid until", () => {
    const node = "d1";
    const quest = createEvent("quest.created", "q", { title: "A", difficulty: "easy", attribute: "mind" }, { wall: 1, counter: 0, node });
    const bad = { ...createEvent("game.restored", GAME_ENTITY, { until: "" }, { wall: 2, counter: 0, node }), data: {} } as AnyEvent;
    expect(visibleEvents([quest, bad])).toHaveLength(2);
  });
});
