import { describe, expect, it } from "vitest";
import {
  createEvent,
  type AnyEvent,
  type Attribute,
  type Difficulty,
  type EventPayloads,
  type EventType,
} from "./events";
import { initialHlc, receive, tick, parseHlc, type Hlc } from "./hlc";
import { projectGame as projectQuests } from "./game";

/** Simulated device with its own clock and device time. */
class Device {
  clock: Hlc;
  constructor(
    id: string,
    public now: number,
  ) {
    this.clock = initialHlc(id);
  }
  emit<T extends EventType>(type: T, entity: string, data: EventPayloads[T]): AnyEvent {
    this.clock = tick(this.clock, this.now);
    return createEvent(type, entity, data, this.clock) as AnyEvent;
  }
  /** Takes over events of another device (sync). */
  sync(events: AnyEvent[]) {
    for (const e of events) this.clock = receive(this.clock, parseHlc(e.hlc), this.now);
  }
}

const Q = "quest-1";
const created = (d: Device) => d.emit("quest.created", Q, { title: "Taxes", difficulty: "normal" });

describe("projectQuests", () => {
  it("creates a quest and grants XP on completion", () => {
    const a = new Device("a", 1000);
    const state = projectQuests([created(a), a.emit("quest.completed", Q, {})]);
    const q = state.quests.get(Q)!;
    expect(q.title).toBe("Taxes");
    expect(q.completedAt).not.toBeNull();
    expect(state.totalXp).toBe(50);
  });

  it("does not depend on the order in which events arrive", () => {
    const a = new Device("a", 1000);
    const events = [
      created(a),
      a.emit("quest.updated", Q, { title: "Tax return" }),
      a.emit("quest.completed", Q, {}),
    ];
    expect(projectQuests([...events].reverse())).toEqual(projectQuests(events));
  });

  it("applies an event received twice only once", () => {
    const a = new Device("a", 1000);
    const events = [created(a), a.emit("quest.completed", Q, {})];
    expect(projectQuests([...events, ...events]).totalXp).toBe(50);
  });

  describe("conflict rules", () => {
    it("different fields changed: both changes apply", () => {
      const a = new Device("a", 1000);
      const b = new Device("b", 1000);
      const c = created(a);
      b.sync([c]);
      a.now = b.now = 2000;
      const ea = a.emit("quest.updated", Q, { title: "New from A" });
      const eb = b.emit("quest.updated", Q, { difficulty: "hard" });
      const q = projectQuests([c, ea, eb]).quests.get(Q)!;
      expect(q.title).toBe("New from A");
      expect(q.difficulty).toBe("hard");
    });

    it("same field changed: the later change applies", () => {
      const a = new Device("a", 1000);
      const b = new Device("b", 1000);
      const c = created(a);
      b.sync([c]);
      a.now = 2000;
      const ea = a.emit("quest.updated", Q, { title: "Earlier (A)" });
      b.now = 3000;
      const eb = b.emit("quest.updated", Q, { title: "Later (B)" });
      expect(projectQuests([c, eb, ea]).quests.get(Q)!.title).toBe("Later (B)");
    });

    it("same field changed: a fast clock does not distort the order", () => {
      // Device B is 10 minutes ahead and changes first. A sees this change
      // and changes afterwards. A must win although A's device time is smaller.
      const a = new Device("a", 1000);
      const b = new Device("b", 1000 + 600_000);
      const c = created(a);
      b.sync([c]);
      const eb = b.emit("quest.updated", Q, { title: "First (B)" });
      a.sync([eb]);
      a.now = 2000;
      const ea = a.emit("quest.updated", Q, { title: "After (A)" });
      expect(projectQuests([c, ea, eb]).quests.get(Q)!.title).toBe("After (A)");
    });

    it("same field at exactly the same time: all devices reach the same result", () => {
      const a = new Device("a", 1000);
      const b = new Device("b", 1000);
      const c = created(a);
      b.sync([c]);
      a.now = b.now = 2000;
      const ea = a.emit("quest.updated", Q, { title: "A" });
      const eb = b.emit("quest.updated", Q, { title: "B" });
      const t1 = projectQuests([c, ea, eb]).quests.get(Q)!.title;
      const t2 = projectQuests([eb, c, ea]).quests.get(Q)!.title;
      expect(t1).toBe(t2);
    });

    it("same quest checked off on two devices: XP only once", () => {
      const a = new Device("a", 1000);
      const b = new Device("b", 1000);
      const c = created(a);
      b.sync([c]);
      const ea = a.emit("quest.completed", Q, {});
      const eb = b.emit("quest.completed", Q, {});
      expect(projectQuests([c, ea, eb]).totalXp).toBe(50);
    });

    it("deleted and edited at the same time: deletion applies", () => {
      const a = new Device("a", 1000);
      const b = new Device("b", 1000);
      const c = created(a);
      b.sync([c]);
      a.now = 2000;
      const del = a.emit("quest.deleted", Q, {});
      b.now = 3000; // the edit is even later
      const upd = b.emit("quest.updated", Q, { title: "Edited" });
      const q = projectQuests([c, del, upd]).quests.get(Q)!;
      expect(q.deleted).toBe(true);
      expect(q.title).toBe("Edited");
    });

    it("restoring from the trash shows the latest state", () => {
      const a = new Device("a", 1000);
      const events = [created(a)];
      a.now = 2000;
      events.push(a.emit("quest.deleted", Q, {}));
      a.now = 3000;
      events.push(a.emit("quest.updated", Q, { title: "Changed in the trash" }));
      a.now = 4000;
      events.push(a.emit("quest.restored", Q, {}));
      const q = projectQuests(events).quests.get(Q)!;
      expect(q.deleted).toBe(false);
      expect(q.title).toBe("Changed in the trash");
    });
  });

  it("XP follow the difficulty at the time of completion", () => {
    const a = new Device("a", 1000);
    const events = [created(a), a.emit("quest.completed", Q, {})];
    events.push(a.emit("quest.updated", Q, { difficulty: "legendary" }));
    expect(projectQuests(events).totalXp).toBe(50);
  });

  it("earned XP remain after deletion", () => {
    const a = new Device("a", 1000);
    const events = [created(a), a.emit("quest.completed", Q, {}), a.emit("quest.deleted", Q, {})];
    expect(projectQuests(events).totalXp).toBe(50);
  });

  it("creates an occurrence only once, even if two devices create it", () => {
    const a = new Device("a", 1000);
    const b = new Device("b", 1000);
    const id = "template-patio:2027";
    const data = { title: "Winterize the patio", difficulty: "normal" as const, template: "template-patio" };
    const state = projectQuests([a.emit("quest.created", id, data), b.emit("quest.created", id, data)]);
    expect(state.quests.size).toBe(1);
    expect(state.quests.get(id)!.template).toBe("template-patio");
  });

  describe("attributes", () => {
    it("credits the XP to the quest's attribute on check-off", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([
        a.emit("quest.created", Q, { title: "Running", difficulty: "hard", attribute: "body" }),
        a.emit("quest.completed", Q, {}),
      ]);
      expect(state.attributeXp.body).toBe(100);
      expect(state.attributeXp.mind).toBe(0);
      expect(state.totalXp).toBe(100);
    });

    it("uses the default Mind for quests without attribute", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([created(a), a.emit("quest.completed", Q, {})]);
      expect(state.quests.get(Q)!.attribute).toBe("mind");
      expect(state.attributeXp.mind).toBe(50);
    });

    it("does not move XP if the attribute is changed after check-off", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([
        a.emit("quest.created", Q, { title: "Q", difficulty: "normal", attribute: "craft" }),
        a.emit("quest.completed", Q, {}),
        a.emit("quest.updated", Q, { attribute: "charisma" }),
      ]);
      expect(state.attributeXp.craft).toBe(50);
      expect(state.attributeXp.charisma).toBe(0);
      expect(state.quests.get(Q)!.attribute).toBe("charisma");
    });

    it("applies an attribute change before check-off", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([
        a.emit("quest.created", Q, { title: "Q", difficulty: "normal", attribute: "craft" }),
        a.emit("quest.updated", Q, { attribute: "knowledge" }),
        a.emit("quest.completed", Q, {}),
      ]);
      expect(state.attributeXp.knowledge).toBe(50);
    });

    it("ignores unknown attribute values", () => {
      const a = new Device("a", 1000);
      const bad = { title: "Q", difficulty: "normal", attribute: "magic" } as unknown as {
        title: string;
        difficulty: "normal";
      };
      const state = projectQuests([a.emit("quest.created", Q, bad)]);
      expect(state.quests.get(Q)!.attribute).toBe("mind");
    });
  });

  describe("balancing the attributes", () => {
    /** Creates and completes a quest; returns both events. */
    function done(d: Device, id: string, attribute: Attribute, difficulty: Difficulty = "legendary") {
      return [
        d.emit("quest.created", id, { title: id, difficulty, attribute }),
        d.emit("quest.completed", id, {}),
      ];
    }

    /** Ten legendary quests (2500 XP) raise an attribute to level 5. */
    function raise(d: Device, attribute: Attribute, prefix: string) {
      return Array.from({ length: 10 }, (_, i) => done(d, `${prefix}${i}`, attribute)).flat();
    }

    it("locks an attribute that is five levels above the lowest", () => {
      const a = new Device("a", 1000);
      const events = [...raise(a, "body", "b"), ...done(a, "too-much", "body")];
      const state = projectQuests(events);
      const q = state.quests.get("too-much")!;
      expect(q.completedAt).not.toBeNull();
      expect(q.lockedAtCompletion).toBe(true);
      expect(q.xp).toBe(0);
      expect(state.attributeXp.body).toBe(2500);
      // No total XP either
      expect(state.totalXp).toBe(2500);
    });

    it("still grants XP for other attributes", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([...raise(a, "body", "b"), ...done(a, "m", "mind")]);
      expect(state.attributeXp.mind).toBe(250);
      expect(state.quests.get("m")!.lockedAtCompletion).toBe(false);
    });

    it("lifts the lock as soon as the lowest attributes have caught up", () => {
      const a = new Device("a", 1000);
      const events = [...raise(a, "body", "b"), ...done(a, "locked", "body")];
      // 500 XP each → level 1; gap to body (level 5) only 4
      for (const attr of ["mind", "charisma", "craft", "knowledge"] as Attribute[]) {
        events.push(...done(a, `${attr}1`, attr), ...done(a, `${attr}2`, attr));
      }
      events.push(...done(a, "again", "body"));
      const state = projectQuests(events);
      expect(state.quests.get("locked")!.xp).toBe(0);
      expect(state.quests.get("again")!.xp).toBe(250);
      expect(state.attributeXp.body).toBe(2750);
    });

    it("stays with a locked completion even if the lock is lifted later", () => {
      const a = new Device("a", 1000);
      // Creation order = HLC order: raise first, then complete while locked,
      // then catch up.
      const events = [...raise(a, "body", "b"), ...done(a, "too-much", "body")];
      for (const attr of ["mind", "charisma", "craft", "knowledge"] as Attribute[]) {
        events.push(...done(a, `${attr}1`, attr), ...done(a, `${attr}2`, attr));
      }
      const state = projectQuests(events);
      expect(state.quests.get("too-much")!.xp).toBe(0);
    });
  });

  describe("JDIs", () => {
    const J = "jdi-1";

    it("grant only total XP of level Trivial, no attribute", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([
        a.emit("quest.created", J, { title: "Take out the trash", difficulty: "trivial", kind: "jdi" }),
        a.emit("quest.completed", J, {}),
      ]);
      const q = state.quests.get(J)!;
      expect(q.kind).toBe("jdi");
      expect(q.xp).toBe(10);
      expect(q.xpAttribute).toBeNull();
      expect(state.totalXp).toBe(10);
      expect(Object.values(state.attributeXp).every((x) => x === 0)).toBe(true);
    });

    it("stay Trivial even if another difficulty is stored or sent later", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([
        a.emit("quest.created", J, { title: "J", difficulty: "legendary", kind: "jdi" }),
        a.emit("quest.updated", J, { difficulty: "hard", attribute: "body", title: "New" }),
        a.emit("quest.completed", J, {}),
      ]);
      const q = state.quests.get(J)!;
      expect(q.difficulty).toBe("trivial");
      expect(q.title).toBe("New");
      expect(state.totalXp).toBe(10);
    });

    it("have no dates, even if older app versions stored some", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([
        a.emit("quest.created", J, { title: "J", difficulty: "trivial", kind: "jdi", due: "2027-01-08" }),
        a.emit("quest.updated", J, { scheduled: "2027-01-07T09:00" }),
      ]);
      const q = state.quests.get(J)!;
      expect(q.due).toBeNull();
      expect(q.scheduled).toBeNull();
    });

    it("are not affected by the attribute lock", () => {
      const a = new Device("a", 1000);
      const events = [];
      for (let i = 0; i < 10; i++) {
        events.push(
          a.emit("quest.created", `b${i}`, { title: "b", difficulty: "legendary", attribute: "mind" }),
          a.emit("quest.completed", `b${i}`, {}),
        );
      }
      events.push(
        a.emit("quest.created", J, { title: "J", difficulty: "trivial", kind: "jdi" }),
        a.emit("quest.completed", J, {}),
      );
      const state = projectQuests(events);
      expect(state.quests.get(J)!.lockedAtCompletion).toBe(false);
      expect(state.totalXp).toBe(2510);
    });

    it("count as a normal quest if the kind is missing", () => {
      const a = new Device("a", 1000);
      const state = projectQuests([created(a)]);
      expect(state.quests.get(Q)!.kind).toBe("quest");
    });
  });

  it("skips events for unknown quests", () => {
    const a = new Device("a", 1000);
    const state = projectQuests([a.emit("quest.completed", "unknown", {})]);
    expect(state.quests.size).toBe(0);
    expect(state.totalXp).toBe(0);
  });
});
