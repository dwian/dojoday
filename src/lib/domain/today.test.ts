import { describe, expect, it } from "vitest";
import { createEvent, type AnyEvent, type EventPayloads, type EventType } from "./events";
import { initialHlc, tick, type Hlc } from "./hlc";
import { projectGame } from "./game";
import { doneTodayByKind, inSupervision, moveDue, nextSupervision, todayContent, type SupervisionWindow } from "./today";

const TODAY = "2027-01-10";

/** A device whose clock starts at 10:00 on TODAY and advances one minute per event. */
function device() {
  let clock: Hlc = initialHlc("a");
  let now = new Date(2027, 0, 10, 10, 0).getTime();
  const events: AnyEvent[] = [];
  return {
    emit<T extends EventType>(type: T, entity: string, data: EventPayloads[T]) {
      now += 60_000;
      clock = tick(clock, now);
      events.push(createEvent(type, entity, data, clock) as AnyEvent);
    },
    counts: () => {
      const s = projectGame(events);
      return doneTodayByKind(s.quests, s.rituals, TODAY);
    },
    content: (now = new Date(2027, 0, 10, 12, 0)) => {
      const s = projectGame(events);
      return todayContent(s.quests, s.campaigns, s.rituals, TODAY, now);
    },
  };
}

const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("todayContent", () => {
  it("lists quests due or scheduled today or earlier, sorted by remaining time", () => {
    const d = device();
    d.emit("quest.created", "later", { title: "Later", difficulty: "easy", due: "2027-01-20" });
    d.emit("quest.created", "noDate", { title: "No date", difficulty: "easy" });
    d.emit("quest.created", "evening", { title: "Evening", difficulty: "easy", due: "2027-01-10T19:00" });
    d.emit("quest.created", "morning", { title: "Morning", difficulty: "easy", due: "2027-01-10T08:00" });
    d.emit("quest.created", "endOfDay", { title: "End of day", difficulty: "easy", due: TODAY });
    d.emit("quest.created", "started", { title: "Started", difficulty: "easy", scheduled: "2027-01-05", due: "2027-02-01" });
    d.emit("quest.created", "scheduledOnly", { title: "Scheduled", difficulty: "easy", scheduled: TODAY });
    d.emit("quest.created", "scheduledLater", { title: "Scheduled later", difficulty: "easy", scheduled: "2027-01-11" });
    expect(ids(d.content().quests)).toEqual(["morning", "evening", "endOfDay", "started", "scheduledOnly"]);
  });

  it("shows a quest scheduled for a time today only from that time on", () => {
    const d = device();
    d.emit("quest.created", "evening", { title: "Evening", difficulty: "easy", scheduled: "2027-01-10T19:00" });
    d.emit("quest.created", "dueEvening", { title: "Due evening", difficulty: "easy", due: "2027-01-10T19:00" });
    d.emit("quest.created", "both", { title: "Both", difficulty: "easy", scheduled: "2027-01-10T18:00", due: TODAY });
    d.emit("quest.created", "late", { title: "Late", difficulty: "easy", scheduled: "2027-01-10T19:00", due: "2027-01-09" });
    expect(ids(d.content().quests)).toEqual(["dueEvening"]);
    expect(ids(d.content().overdue)).toEqual(["late"]);
    expect(ids(d.content(new Date(2027, 0, 10, 19, 0)).quests)).toEqual(["dueEvening", "both", "evening"]);
  });

  it("lists unlocked quests of active campaigns, those without due date last", () => {
    const d = device();
    d.emit("campaign.created", "c", { title: "Move", color: "red" });
    d.emit("quest.created", "first", { title: "Boxes", difficulty: "easy", campaign: "c" });
    d.emit("quest.created", "next", { title: "Pack", difficulty: "easy", campaign: "c", after: "first" });
    d.emit("quest.created", "dated", { title: "Lease", difficulty: "easy", campaign: "c", due: "2027-02-01" });
    d.emit("quest.created", "plain", { title: "Scheduled", difficulty: "easy", scheduled: TODAY });
    d.emit("campaign.created", "p", { title: "Later", color: "blue", planned: true });
    d.emit("quest.created", "planned", { title: "Planned", difficulty: "easy", campaign: "p" });
    expect(ids(d.content().quests)).toEqual(["dated", "plain", "first"]);
  });

  it("keeps quests due on earlier days apart as overdue", () => {
    const d = device();
    d.emit("quest.created", "old", { title: "Old", difficulty: "easy", due: "2027-01-02" });
    d.emit("quest.created", "yesterday", { title: "Yesterday", difficulty: "easy", due: "2027-01-09T12:00" });
    d.emit("quest.created", "today", { title: "Today", difficulty: "easy", due: "2027-01-10T08:00" });
    const c = d.content();
    expect(ids(c.overdue)).toEqual(["old", "yesterday"]);
    expect(ids(c.quests)).toEqual(["today"]);
  });

  it("lists all open JDIs and leaves out completed and deleted entries", () => {
    const d = device();
    d.emit("quest.created", "j1", { title: "Call", difficulty: "trivial", kind: "jdi" });
    d.emit("quest.created", "j2", { title: "File", difficulty: "trivial", kind: "jdi" });
    d.emit("quest.created", "q", { title: "Due", difficulty: "easy", due: TODAY });
    d.emit("quest.completed", "j2", {});
    d.emit("quest.deleted", "q", {});
    const c = d.content();
    expect(ids(c.jdis)).toEqual(["j1"]);
    expect(c.quests).toEqual([]);
  });

  it("shows rituals still open today and counts everything completed today", () => {
    const d = device();
    d.emit("ritual.created", "daily", { title: "Stretch", difficulty: "easy", attribute: "body", frequency: "daily" });
    d.emit("ritual.created", "done", { title: "Walk", difficulty: "easy", attribute: "body", frequency: "daily" });
    d.emit("ritual.created", "weekly", { title: "Clean", difficulty: "easy", attribute: "craft", frequency: "weekly" });
    d.emit("ritual.created", "weeklyDone", { title: "Shop", difficulty: "easy", attribute: "craft", frequency: "weekly" });
    d.emit("ritual.performed", "done", { day: TODAY });
    d.emit("ritual.performed", "weeklyDone", { day: "2027-01-08" });
    d.emit("quest.created", "j", { title: "Call", difficulty: "trivial", kind: "jdi" });
    d.emit("quest.completed", "j", {});
    const c = d.content();
    // weeklyDone earns XP again only from 2027-01-13
    expect(ids(c.rituals)).toEqual(["daily", "weekly"]);
    expect(c.doneToday).toBe(2);
  });

  it("leaves out locked campaign quests", () => {
    const d = device();
    d.emit("campaign.created", "c", { title: "Move", color: "green", reward: "" });
    d.emit("quest.created", "A", { title: "Boxes", difficulty: "easy", campaign: "c", due: TODAY });
    d.emit("quest.created", "B", { title: "Pack", difficulty: "easy", campaign: "c", after: "A", due: TODAY });
    expect(ids(d.content().quests)).toEqual(["A"]);
  });
});

describe("doneTodayByKind", () => {
  it("counts entries completed today per section", () => {
    const d = device();
    d.emit("quest.created", "j", { title: "Call", difficulty: "trivial", kind: "jdi" });
    d.emit("quest.created", "q1", { title: "One", difficulty: "easy" });
    d.emit("quest.created", "q2", { title: "Two", difficulty: "easy" });
    d.emit("ritual.created", "r", { title: "Walk", difficulty: "easy", attribute: "body", frequency: "daily" });
    d.emit("quest.completed", "j", {});
    d.emit("quest.completed", "q1", {});
    d.emit("quest.completed", "q2", {});
    d.emit("quest.deleted", "q2", {});
    d.emit("ritual.performed", "r", { day: TODAY });
    expect(d.counts()).toEqual({ jdi: 1, quest: 1, ritual: 1 });
  });
});

describe("moveDue", () => {
  it("moves to today or tomorrow and keeps the time", () => {
    expect(moveDue("2027-01-02T09:30", TODAY, 0)).toBe("2027-01-10T09:30");
    expect(moveDue("2027-01-02", TODAY, 1)).toBe("2027-01-11");
    expect(moveDue(null, TODAY, 1)).toBe("2027-01-11");
  });
});

describe("supervision windows", () => {
  // 2027-01-09 is a Saturday (weekday 5)
  const saturday: SupervisionWindow = { days: [5], start: "10:00", minutes: 120 };
  const lateNight: SupervisionWindow = { days: [0], start: "23:30", minutes: 60 };

  it("detects whether now lies in a window", () => {
    expect(inSupervision([saturday], new Date(2027, 0, 9, 9, 59))).toBe(false);
    expect(inSupervision([saturday], new Date(2027, 0, 9, 10, 0))).toBe(true);
    expect(inSupervision([saturday], new Date(2027, 0, 9, 11, 59))).toBe(true);
    expect(inSupervision([saturday], new Date(2027, 0, 9, 12, 0))).toBe(false);
    expect(inSupervision([saturday], new Date(2027, 0, 10, 10, 30))).toBe(false);
  });

  it("handles windows running past midnight", () => {
    // Monday 2027-01-11, 23:30 to Tuesday 00:30
    expect(inSupervision([lateNight], new Date(2027, 0, 12, 0, 15))).toBe(true);
    expect(inSupervision([lateNight], new Date(2027, 0, 12, 0, 30))).toBe(false);
  });

  it("finds the next window", () => {
    expect(nextSupervision([saturday, lateNight], new Date(2027, 0, 10, 12, 0))).toEqual(new Date(2027, 0, 11, 23, 30));
    expect(nextSupervision([saturday], new Date(2027, 0, 9, 10, 30))).toEqual(new Date(2027, 0, 16, 10, 0));
    expect(nextSupervision([], new Date())).toBeNull();
  });
});
