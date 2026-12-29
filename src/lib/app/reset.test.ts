import { describe, expect, it } from "vitest";
import { AppService } from "./appService";
import { InMemoryEventStore } from "../storage/eventStore";
import { createEvent, type AnyEvent, type EventPayloads, type EventType } from "../domain/events";
import { initialHlc, tick, type Hlc } from "../domain/hlc";
import { projectGame } from "../domain/game";
import { resetCandidates } from "../domain/reset";

const DAY = 86_400_000;
/** 2027-01-10, 12:00 local time */
const START = new Date(2027, 0, 10, 12).getTime();

async function service() {
  let now = START;
  const clock = { advance: (ms: number) => (now += ms) };
  const s = await AppService.open(new InMemoryEventStore(), () => now);
  return { s, clock };
}

describe("reset", () => {
  it("sets XP and streaks to zero, empties completed and trash", async () => {
    const { s, clock } = await service();
    const r = (await s.createRitual({ title: "Running", difficulty: "normal", frequency: "daily" }))!;
    await s.performRitual(r);
    clock.advance(DAY);
    await s.performRitual(r);
    const done = await s.create({ title: "Completed", difficulty: "hard" });
    await s.complete(done);
    const trashed = await s.create({ title: "Gone", difficulty: "easy" });
    await s.delete(trashed);
    expect(s.state().totalXp).toBeGreaterThan(0);

    await s.reset(new Set([r]));
    const st = s.state();
    expect(st.totalXp).toBe(0);
    expect(Object.values(st.attributeXp).every((x) => x === 0)).toBe(true);
    expect(st.rituals.get(r)).toMatchObject({ streak: 0, bestStreak: 0, xp: 0, lastCountedDay: null });
    expect(st.quests.has(done)).toBe(false);
    expect(st.quests.has(trashed)).toBe(false);
  });

  it("keeps checked entries with their dates and removes the others", async () => {
    const { s } = await service();
    const keep = await s.create({ title: "Keep", difficulty: "easy", due: "2027-02-01T10:00" });
    const drop = await s.create({ title: "Gone", difficulty: "easy" });
    const jdi = (await s.createJdi("Short"))!;
    const ritual = (await s.createRitual({ title: "Read", difficulty: "easy", frequency: "weekly" }))!;
    await s.reset(new Set([keep]));
    const st = s.state();
    expect(st.quests.get(keep)?.due).toBe("2027-02-01T10:00");
    expect(st.quests.has(drop)).toBe(false);
    expect(st.quests.has(jdi)).toBe(false);
    expect(st.rituals.has(ritual)).toBe(false);
  });

  it("treats campaigns as a whole; finished ones are dropped", async () => {
    const { s } = await service();
    const fields = { difficulty: "easy" as const, attribute: "mind" as const };
    const kept = (await s.createCampaign({ title: "Keep", color: "red" }))!;
    const a = (await s.createCampaignQuest(kept, { title: "A", ...fields }, null))!;
    const b = (await s.createCampaignQuest(kept, { title: "B", ...fields }, a))!;
    await s.activateCampaign(kept);
    await s.complete(a);
    const dropped = (await s.createCampaign({ title: "Gone", color: "blue" }))!;
    const x = (await s.createCampaignQuest(dropped, { title: "X", ...fields }, null))!;
    const finished = (await s.createCampaign({ title: "Done", color: "green" }))!;
    const f = (await s.createCampaignQuest(finished, { title: "F", ...fields }, null))!;
    await s.activateCampaign(finished);
    await s.complete(f);

    const c = resetCandidates(s.state());
    expect(c.campaigns.map((k) => k.title)).toEqual(["Gone", "Keep"]);
    expect(c.quests).toEqual([]); // campaign quests are not listed individually

    await s.reset(new Set([kept]));
    const st = s.state();
    expect(st.campaigns.has(kept)).toBe(true);
    expect(st.quests.has(a)).toBe(false); // completed
    expect(st.quests.has(b)).toBe(true);
    expect(st.campaigns.has(dropped)).toBe(false);
    expect(st.quests.has(x)).toBe(false);
    expect(st.campaigns.has(finished)).toBe(false);
  });

  it("keeps a series with its open occurrence and assigns no number twice", async () => {
    const { s, clock } = await service();
    const tpl = (await s.createRecurring({
      title: "Watering",
      difficulty: "easy",
      attribute: "craft",
      every: 1,
      unit: "week",
      anchor: "completion",
      start: "2027-01-10",
    }))!;
    await s.complete(`${tpl}:1`);
    expect(s.state().quests.has(`${tpl}:2`)).toBe(true);

    await s.reset(new Set([tpl]));
    expect(s.state().quests.has(`${tpl}:1`)).toBe(false);
    expect(s.state().quests.has(`${tpl}:2`)).toBe(true);
    expect(await s.ensureRecurring()).toBe(0);

    clock.advance(DAY);
    await s.complete(`${tpl}:2`);
    expect(s.state().quests.has(`${tpl}:3`)).toBe(true);
    expect(s.state().quests.has(`${tpl}:1`)).toBe(false);
  });

  it("ends deselected series along with their open occurrence", async () => {
    const { s } = await service();
    const tpl = (await s.createRecurring({
      title: "Filter",
      difficulty: "easy",
      attribute: "craft",
      every: 3,
      unit: "month",
      anchor: "calendar",
      start: "2027-02-01",
    }))!;
    await s.reset(new Set());
    expect(s.state().templates.has(tpl)).toBe(false);
    expect(s.state().quests.has(`${tpl}:1`)).toBe(false);
    expect(await s.ensureRecurring()).toBe(0);
  });

  it("grants XP again after the reset", async () => {
    const { s } = await service();
    await s.reset(new Set());
    const q = await s.create({ title: "New", difficulty: "hard" });
    await s.complete(q);
    expect(s.state().totalXp).toBe(100);
  });
});

describe("reset and sync", () => {
  function device(id: string, start: number) {
    let clock: Hlc = initialHlc(id);
    let now = start;
    return <T extends EventType>(type: T, entity: string, data: EventPayloads[T]): AnyEvent => {
      now += 1000;
      clock = tick(clock, now);
      return createEvent(type, entity, data, clock) as AnyEvent;
    };
  }

  it("keeps entries another device created offline", () => {
    const a = device("a", 1_000_000);
    const b = device("b", 1_000_500);
    const events = [
      a("quest.created", "known", { title: "Known", difficulty: "easy" }),
      // Device B creates a quest offline that A does not know
      b("quest.created", "offline", { title: "Offline", difficulty: "easy" }),
      a("game.reset", "game", { quests: ["known"], rituals: [], templates: [], campaigns: [] }),
    ];
    const st = projectGame(events);
    expect(st.quests.has("known")).toBe(false);
    expect(st.quests.has("offline")).toBe(true);
  });

  it("ignores later events for removed entries", () => {
    const a = device("a", 1_000_000);
    const events = [
      a("recurring.created", "T", {
        title: "Series",
        difficulty: "easy",
        attribute: "craft",
        every: 1,
        unit: "week",
        anchor: "calendar",
        start: "2027-01-10",
      }),
      a("quest.created", "T:1", { title: "Series", difficulty: "easy", template: "T", due: "2027-01-10" }),
      a("quest.created", "Q", { title: "Q", difficulty: "hard" }),
      a("game.reset", "game", { quests: ["Q"], rituals: [], templates: ["T"], campaigns: [] }),
      // Another device did not know about the reset yet
      a("quest.completed", "Q", {}),
      a("quest.created", "T:2", { title: "Series", difficulty: "easy", template: "T", due: "2027-01-17" }),
    ];
    const st = projectGame(events);
    expect(st.quests.size).toBe(0);
    expect(st.totalXp).toBe(0);
  });
});
