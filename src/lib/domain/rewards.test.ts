import { describe, expect, it } from "vitest";
import { createEvent, type AnyEvent, type EventPayloads, type EventType } from "./events";
import { initialHlc, tick, type Hlc } from "./hlc";
import { projectGame } from "./game";
import { readyRewards, rewardStatus } from "./rewards";

function device() {
  let clock: Hlc = initialHlc("a");
  let now = 1_000_000;
  const events: AnyEvent[] = [];
  return {
    emit<T extends EventType>(type: T, entity: string, data: EventPayloads[T]) {
      now += 61_000;
      clock = tick(clock, now);
      events.push(createEvent(type, entity, data, clock) as AnyEvent);
    },
    status(id: string) {
      const s = projectGame(events);
      return rewardStatus(s.rewards.get(id)!, s);
    },
    ready: () => {
      const s = projectGame(events);
      return readyRewards(s.rewards, s).map((r) => r.id);
    },
  };
}

/** Completes `n` legendary quests (250 XP each) for `attribute`. */
function earn(d: ReturnType<typeof device>, attribute: "body" | "mind", n: number, prefix: string) {
  for (let i = 0; i < n; i++) {
    d.emit("quest.created", `${prefix}${i}`, { title: "Q", difficulty: "legendary", attribute });
    d.emit("quest.completed", `${prefix}${i}`, {});
  }
}

describe("rewards", () => {
  it("waits for the level, is ready once and stays claimed", () => {
    const d = device();
    d.emit("reward.created", "r", { title: "Cinema", target: "character", level: 1 });
    expect(d.status("r")).toEqual({ state: "waiting", levelsLeft: 1 });
    earn(d, "mind", 3, "q"); // 750 XP: level 1
    expect(d.status("r")).toEqual({ state: "ready" });
    d.emit("reward.claimed", "r", {});
    expect(d.status("r")).toEqual({ state: "claimed" });
  });

  it("recurs every N levels and keeps missed thresholds owed", () => {
    const d = device();
    d.emit("reward.created", "r", { title: "Book", target: "attribute", attribute: "body", level: 1, every: 1 });
    d.emit("reward.created", "m", { title: "Mind", target: "attribute", attribute: "mind", level: 1 });
    earn(d, "body", 5, "q"); // 1250 XP: body level 2
    expect(d.ready()).toEqual(["r"]);
    d.emit("reward.claimed", "r", {});
    expect(d.status("r")).toEqual({ state: "ready" }); // level 2 still owed
    d.emit("reward.claimed", "r", {});
    expect(d.status("r")).toEqual({ state: "waiting", levelsLeft: 1 });
  });

  it("starts claims again after a reset", () => {
    const d = device();
    d.emit("reward.created", "r", { title: "Cinema", target: "character", level: 1 });
    earn(d, "mind", 3, "q");
    d.emit("reward.claimed", "r", {});
    d.emit("game.reset", "game", { quests: [], rituals: [], templates: [], campaigns: [] });
    expect(d.status("r")).toEqual({ state: "waiting", levelsLeft: 1 });
  });

  it("is gone with its campaign", () => {
    const d = device();
    d.emit("campaign.created", "c", { title: "Move", color: "red" });
    d.emit("reward.created", "r", { title: "Party", target: "campaign", campaign: "c" });
    expect(d.status("r")).toEqual({ state: "waiting", levelsLeft: null });
    d.emit("campaign.deleted", "c", {});
    expect(d.status("r")).toEqual({ state: "gone" });
  });
});
