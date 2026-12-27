import { describe, expect, it } from "vitest";
import { createEvent, type AnyEvent, type EventPayloads, type EventType } from "./events";
import { initialHlc, tick, type Hlc } from "./hlc";
import { projectGame } from "./game";
import {
  campaignQuests,
  defaultPredecessor,
  runningCampaigns,
  withinCampaignLimit,
  campaignStatus,
  isActionable,
  isUnlocked,
  predecessorOptions,
  rewardPending,
} from "./campaigns";

/** A device whose clock advances one second per event. */
function device() {
  let clock: Hlc = initialHlc("a");
  let now = 1_000_000;
  const events: AnyEvent[] = [];
  return {
    events,
    emit<T extends EventType>(type: T, entity: string, data: EventPayloads[T]) {
      now += 1000;
      clock = tick(clock, now);
      events.push(createEvent(type, entity, data, clock) as AnyEvent);
    },
    state: () => projectGame(events),
  };
}

const C = "camp";

/** Campaign with quests A → B → C and D (also after A). */
function setup() {
  const d = device();
  d.emit("campaign.created", C, { title: "Move", color: "green", reward: "Eat out" });
  d.emit("quest.created", "A", { title: "Boxes", difficulty: "easy", campaign: C });
  d.emit("quest.created", "B", { title: "Pack", difficulty: "normal", campaign: C, after: "A" });
  d.emit("quest.created", "C", { title: "Carry", difficulty: "hard", campaign: C, after: "B" });
  d.emit("quest.created", "D", { title: "Register address", difficulty: "easy", campaign: C, after: "A" });
  return d;
}

const unlockedIds = (d: ReturnType<typeof device>) => {
  const s = d.state();
  return [...s.quests.values()].filter((q) => isActionable(q, s.quests, s.campaigns)).map((q) => q.id);
};

describe("campaigns", () => {
  it("creates a campaign and the fields of its quests", () => {
    const s = setup().state();
    expect(s.campaigns.get(C)).toMatchObject({ title: "Move", color: "green", reward: "Eat out", deleted: false });
    expect(s.quests.get("B")).toMatchObject({ campaign: C, after: "A" });
  });

  it("unlocks only quests whose predecessor is completed; parallel ones are possible", () => {
    const d = setup();
    expect(unlockedIds(d)).toEqual(["A"]);
    d.emit("quest.completed", "A", {});
    expect(unlockedIds(d)).toEqual(["B", "D"]);
  });

  it("grants XP for campaign quests like for other quests, the campaign itself grants none", () => {
    const d = setup();
    d.emit("quest.completed", "A", {});
    expect(d.state().totalXp).toBe(d.state().quests.get("A")!.xp);
    expect(d.state().totalXp).toBeGreaterThan(0);
  });

  it("skips a deleted predecessor", () => {
    const d = setup();
    d.emit("quest.completed", "A", {});
    d.emit("quest.deleted", "B", {});
    // C now depends on A (completed)
    expect(unlockedIds(d)).toEqual(["C", "D"]);
  });

  it("unlocks quests in a cycle", () => {
    const d = setup();
    // Concurrent changes on two devices: A after C, C after B, B after A
    d.emit("quest.updated", "A", { after: "C" });
    const s = d.state();
    for (const id of ["A", "B", "C"]) expect(isUnlocked(s.quests.get(id)!, s.quests)).toBe(true);
    // D depends on the cycle but is not part of it
    expect(isUnlocked(s.quests.get("D")!, s.quests)).toBe(false);
  });

  it("ignores a predecessor from another campaign", () => {
    const d = setup();
    d.emit("quest.created", "X", { title: "Foreign", difficulty: "easy", campaign: "other", after: "A" });
    const s = d.state();
    expect(isUnlocked(s.quests.get("X")!, s.quests)).toBe(true);
  });

  it("does not offer successors as predecessor", () => {
    const s = setup().state();
    const ids = (q?: string) => predecessorOptions(C, s.quests, q ? s.quests.get(q) : undefined).map((x) => x.id);
    expect(ids("B")).toEqual(["A", "D"]);
    expect(ids("A")).toEqual([]);
    expect(ids()).toEqual(["A", "B", "D", "C"]);
  });

  it("orders by sequence", () => {
    const s = setup().state();
    expect(campaignQuests(C, s.quests).map((q) => q.id)).toEqual(["A", "B", "D", "C"]);
  });

  it("finishes when all quests are completed; the reward waits to be claimed", () => {
    const d = setup();
    for (const id of ["A", "B", "C", "D"]) d.emit("quest.completed", id, {});
    let s = d.state();
    expect(campaignStatus(C, s.quests)).toBe("completed");
    expect(rewardPending(s.campaigns.get(C)!, s.quests)).toBe(true);
    d.emit("campaign.rewardClaimed", C, {});
    s = d.state();
    expect(rewardPending(s.campaigns.get(C)!, s.quests)).toBe(false);
    // New quest: campaign open again, reward stays claimed
    d.emit("quest.created", "E", { title: "Party", difficulty: "easy", campaign: C, after: "C" });
    s = d.state();
    expect(campaignStatus(C, s.quests)).toBe("open");
    expect(s.campaigns.get(C)!.rewardClaimedAt).not.toBeNull();
  });

  it("hides the open quests of a deleted campaign and shows them after restoring", () => {
    const d = setup();
    d.emit("campaign.deleted", C, {});
    expect(unlockedIds(d)).toEqual([]);
    d.emit("campaign.restored", C, {});
    expect(unlockedIds(d)).toEqual(["A"]);
  });

  it("changes title, colour and reward", () => {
    const d = setup();
    d.emit("campaign.updated", C, { color: "purple", reward: "Cinema" });
    expect(d.state().campaigns.get(C)).toMatchObject({ title: "Move", color: "purple", reward: "Cinema" });
  });

  it("lets a quest without campaign but with a due date lock", () => {
    const d = setup();
    d.emit("quest.created", "EX", { title: "Exam", difficulty: "hard", due: "2027-07-01" });
    d.emit("quest.updated", "A", { after: "EX" });
    expect(unlockedIds(d)).toEqual(["EX"]);
    d.emit("quest.completed", "EX", {});
    expect(unlockedIds(d)).toEqual(["A"]);
  });

  it("offers as predecessor only quests without campaign with a due date, none from other campaigns", () => {
    const d = setup();
    d.emit("quest.created", "EX", { title: "Exam", difficulty: "hard", due: "2027-07-01" });
    d.emit("quest.created", "NO", { title: "No date", difficulty: "easy" });
    d.emit("quest.created", "J", { title: "JDI", difficulty: "trivial", kind: "jdi", due: "2027-07-01" });
    d.emit("campaign.created", "other", { title: "Garden", color: "red", reward: "" });
    d.emit("quest.created", "O", { title: "Foreign", difficulty: "easy", campaign: "other", due: "2027-07-01" });
    const s = d.state();
    const ids = predecessorOptions(C, s.quests, s.quests.get("A")).map((q) => q.id);
    expect(ids).toEqual(["EX"]);
  });

  it("suggests the most recently created quest only if it belongs to the chosen campaign", () => {
    const d = setup();
    let s = d.state();
    expect(defaultPredecessor(C, s.quests)).toBe("D");
    expect(defaultPredecessor("other", s.quests)).toBeNull();
    expect(defaultPredecessor(null, s.quests)).toBeNull();
    d.emit("quest.created", "Z", { title: "Single", difficulty: "easy" });
    s = d.state();
    expect(defaultPredecessor(C, s.quests)).toBeNull();
  });

  it("counts only running campaigns towards the limit of 4 + Cloud Gate", () => {
    const d = setup();
    d.emit("campaign.created", "empty", { title: "Empty", color: "red", reward: "" });
    d.emit("campaign.created", "finished", { title: "Done", color: "red", reward: "" });
    d.emit("quest.created", "F", { title: "F", difficulty: "easy", campaign: "finished" });
    d.emit("quest.completed", "F", {});
    d.emit("campaign.created", "gone", { title: "Gone", color: "red", reward: "" });
    d.emit("campaign.deleted", "gone", {});
    const s = d.state();
    expect([...runningCampaigns(s.campaigns, s.quests)].sort()).toEqual([C, "empty"].sort());
    expect(withinCampaignLimit(new Set(["1", "2", "3", "4"]), null)).toBe(true);
    expect(withinCampaignLimit(new Set(["1", "2", "3", "4", "5"]), null)).toBe(false);
    expect(withinCampaignLimit(new Set(["1", "2", "3", "4", "5"]), "5")).toBe(true);
  });
});
