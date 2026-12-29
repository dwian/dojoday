import { describe, expect, it } from "vitest";
import { parseHlc, compareHlc } from "../domain/hlc";
import { InMemoryEventStore } from "../storage/eventStore";
import { AppService } from "./appService";
import type { AnyEvent } from "../domain/events";

describe("AppService", () => {
  it("creates the device ID once and keeps it", async () => {
    const store = new InMemoryEventStore();
    const s1 = await AppService.open(store);
    const s2 = await AppService.open(store);
    expect(s1.deviceId).toBe(s2.deviceId);
  });

  it("creates quests, completes them and computes XP", async () => {
    const service = await AppService.open(new InMemoryEventStore());
    const id = await service.create({ title: "Winterize the patio", difficulty: "hard" });
    await service.complete(id);
    expect(service.state().quests.get(id)?.completedAt).not.toBeNull();
    expect(service.state().totalXp).toBe(100);
  });

  it("creates no further event when checked off a second time", async () => {
    const store = new InMemoryEventStore();
    const service = await AppService.open(store);
    const id = await service.create({ title: "Q", difficulty: "easy" });
    await service.complete(id);
    await service.complete(id);
    expect((await store.load()).events.filter((e) => e.type === "quest.completed")).toHaveLength(1);
  });

  it("restores the state from the log after a restart", async () => {
    const store = new InMemoryEventStore();
    const s1 = await AppService.open(store);
    const id = await s1.create({ title: "Q", difficulty: "normal" });
    await s1.update(id, { title: "Q2" });
    await s1.complete(id);

    const s2 = await AppService.open(store);
    expect(s2.state()).toEqual(s1.state());
  });

  it("assigns later HLC values after a restart, even if the device time jumps back", async () => {
    const store = new InMemoryEventStore();
    const s1 = await AppService.open(store, () => 50_000);
    await s1.create({ title: "Q", difficulty: "normal" });
    const before = parseHlc((await store.maxHlc())!);

    const s2 = await AppService.open(store, () => 1_000); // clock set back
    await s2.create({ title: "Q2", difficulty: "normal" });
    const after = parseHlc((await store.maxHlc())!);
    expect(compareHlc(before, after)).toBeLessThan(0);
  });

  it("reports a required update for events of a newer schema version", async () => {
    const store = new InMemoryEventStore();
    const s1 = await AppService.open(store);
    await s1.create({ title: "Q", difficulty: "normal" });
    expect(s1.updateRequired).toBe(false);

    // A device with a newer app version wrote an event.
    const newer = { ...(await store.load()).events[0], id: "new", v: 99, hlc: "999999999999999|000000|x" };
    await store.append(newer as AnyEvent);

    const s2 = await AppService.open(store);
    expect(s2.updateRequired).toBe(true);
    expect(s2.state().quests.size).toBe(1); // existing data stays visible
  });

  it("reports a required update for an unknown event type", async () => {
    const store = new InMemoryEventStore();
    const s1 = await AppService.open(store);
    await s1.create({ title: "Q", difficulty: "normal" });
    const unknown = { ...(await store.load()).events[0], id: "new", type: "future.unknown" };
    await store.append(unknown as unknown as AnyEvent);
    expect((await AppService.open(store)).updateRequired).toBe(true);
  });

  it("creates own events after those of a newer version", async () => {
    const store = new InMemoryEventStore();
    const s1 = await AppService.open(store, () => 1000);
    await s1.create({ title: "Q", difficulty: "normal" });
    const future = "000000000900000|000000|x";
    const newer = { ...(await store.load()).events[0], id: "new", v: 99, hlc: future };
    await store.append(newer as AnyEvent);

    const s2 = await AppService.open(store, () => 1000);
    await s2.create({ title: "Q2", difficulty: "normal" });
    expect((await store.maxHlc())! > future).toBe(true);
  });

  it("stores the salutation and keeps it after a restart", async () => {
    const store = new InMemoryEventStore();
    const s1 = await AppService.open(store);
    expect(s1.state().profile.salutation).toBeNull();
    await s1.setSalutation("w");
    expect((await AppService.open(store)).state().profile.salutation).toBe("w");
  });

  describe("JDIs", () => {
    it("creates a JDI with Trivial and without attribute", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const id = (await s.createJdi("  Take out the trash  "))!;
      const [e] = (await store.load()).events;
      expect(e.data).toEqual({ title: "Take out the trash", difficulty: "trivial", kind: "jdi" });
      expect(s.state().quests.get(id)!.kind).toBe("jdi");
    });

    it("creates nothing without a title", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      expect(await s.createJdi("   ")).toBeNull();
      expect((await store.load()).events).toHaveLength(0);
    });

    it("stores only the title when editing", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const id = (await s.createJdi("Old"))!;
      await s.update(id, { title: "New", difficulty: "hard", attribute: "body" });
      const upd = (await store.load()).events.filter((e) => e.type === "quest.updated");
      expect(upd.map((e) => e.data)).toEqual([{ title: "New" }]);
    });
  });

  describe("due date and scheduling", () => {
    it("stores dates on creation, empty ones are dropped", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const id = await s.create({ title: "Dentist", difficulty: "easy", due: "2027-01-12T09:00", scheduled: "" });
      const [e] = (await store.load()).events;
      expect(e.data).toEqual({ title: "Dentist", difficulty: "easy", attribute: "mind", due: "2027-01-12T09:00" });
      expect(s.state().quests.get(id)!.due).toBe("2027-01-12T09:00");
      expect(s.state().quests.get(id)!.scheduled).toBeNull();
    });

    it("changes and removes dates; only changes are stored", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const id = await s.create({ title: "Taxes", difficulty: "hard", due: "2027-05-31" });
      await s.update(id, { due: "2027-05-31", scheduled: "2027-03-01" });
      await s.update(id, { due: "" });
      const upd = (await store.load()).events.filter((e) => e.type === "quest.updated").map((e) => e.data);
      expect(upd).toEqual([{ scheduled: "2027-03-01" }, { due: null }]);
      const q = s.state().quests.get(id)!;
      expect(q.due).toBeNull();
      expect(q.scheduled).toBe("2027-03-01");
    });

    it("discards invalid dates", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const id = await s.create({ title: "Q", difficulty: "easy", due: "31.05.2027" });
      expect(s.state().quests.get(id)!.due).toBeNull();
    });

    it("stores no dates for JDIs", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const id = (await s.createJdi("Pick up parcel"))!;
      const before = (await store.all()).length;
      await s.update(id, { due: "2027-01-08", difficulty: "hard" });
      expect((await store.all()).length).toBe(before);
      expect(s.state().quests.get(id)!.due).toBeNull();
    });
  });

  describe("recurring quests", () => {
    const open = (s: AppService) =>
      [...s.state().quests.values()].filter((q) => q.template && !q.completedAt && !q.deleted);

    it("creates the first occurrence when the template is created", async () => {
      const s = await AppService.open(new InMemoryEventStore(), () => new Date(2027, 0, 5, 10).getTime());
      const tplId = (await s.createRecurring({
        title: "Change filter", difficulty: "easy", attribute: "craft",
        every: 3, unit: "month", anchor: "completion", start: "2027-01-10",
      }))!;
      const [q] = open(s);
      expect(q.id).toBe(`${tplId}:1`);
      expect(q.due).toBe("2027-01-10");
      expect(q.attribute).toBe("craft");
    });

    it("creates the next one right after completion, at most one open", async () => {
      const s = await AppService.open(new InMemoryEventStore(), () => new Date(2027, 0, 12, 10).getTime());
      const tplId = (await s.createRecurring({
        title: "Filter", difficulty: "easy", attribute: "craft",
        every: 3, unit: "month", anchor: "completion", start: "2027-01-10",
      }))!;
      await s.ensureRecurring();
      expect(open(s)).toHaveLength(1);
      await s.complete(`${tplId}:1`);
      const next = open(s);
      expect(next.map((q) => [q.id, q.due])).toEqual([[`${tplId}:2`, "2027-04-12"]]);
      expect(s.state().totalXp).toBe(25);
    });

    it("creates the next one after deletion (skipping), without XP", async () => {
      const s = await AppService.open(new InMemoryEventStore(), () => new Date(2027, 0, 12, 10).getTime());
      const tplId = (await s.createRecurring({
        title: "Taxes", difficulty: "hard", attribute: "knowledge",
        every: 1, unit: "year", anchor: "calendar", start: "2027-05-31",
      }))!;
      await s.delete(`${tplId}:1`);
      expect(open(s).map((q) => q.due)).toEqual(["2028-05-31"]);
      expect(s.state().totalXp).toBe(0);
    });

    it("creates none after ending and again after resuming", async () => {
      const s = await AppService.open(new InMemoryEventStore(), () => new Date(2027, 0, 12, 10).getTime());
      const tplId = (await s.createRecurring({
        title: "Taxes", difficulty: "hard", attribute: "knowledge",
        every: 1, unit: "year", anchor: "calendar", start: "2027-05-31",
      }))!;
      await s.endRecurring(tplId);
      await s.complete(`${tplId}:1`);
      expect(open(s)).toHaveLength(0);
      await s.resumeRecurring(tplId);
      expect(open(s).map((q) => q.id)).toEqual([`${tplId}:2`]);
    });

    it("rejects a template without a valid first date", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      expect(await s.createRecurring({
        title: "X", difficulty: "easy", attribute: "mind", every: 1, unit: "week", anchor: "calendar", start: "",
      })).toBeNull();
    });
  });

  describe("rituals", () => {
    it("stores the ritual day with the day boundary at 3 a.m. on completion", async () => {
      const store = new InMemoryEventStore();
      let now = new Date(2027, 0, 5, 0, 30).getTime(); // 00:30 → counts for Jan 4
      const s = await AppService.open(store, () => now);
      const id = (await s.createRitual({ title: "Read", difficulty: "easy", frequency: "daily" }))!;
      await s.performRitual(id);
      const performed = (await store.load()).events.filter((e) => e.type === "ritual.performed");
      expect(performed.map((e) => e.data)).toEqual([{ day: "2027-01-04" }]);
      expect(s.state().rituals.get(id)!.attribute).toBe("body");
      now += 4 * 3_600_000; // 04:30 → new day
      expect(s.today()).toBe("2027-01-05");
    });

    it("does not store ineffective performances", async () => {
      const store = new InMemoryEventStore();
      let now = new Date(2027, 0, 5, 10, 0).getTime();
      const s = await AppService.open(store, () => now);
      const id = (await s.createRitual({ title: "Water", difficulty: "trivial", frequency: "daily", timesPerDay: 2 }))!;
      await s.performRitual(id);
      now += 10_000; // within 60 seconds
      await s.performRitual(id);
      now += 120_000;
      await s.performRitual(id); // daily target met
      now += 120_000;
      await s.performRitual(id); // already met
      const performed = (await store.load()).events.filter((e) => e.type === "ritual.performed");
      expect(performed).toHaveLength(2);
      expect(s.state().totalXp).toBe(6); // 5 × 1.1 = 5.5 → 6
    });
  });

  describe("editing", () => {
    it("stores only fields that actually changed", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const id = await s.create({ title: "Old", difficulty: "normal", attribute: "mind" });
      await s.update(id, { title: "New", difficulty: "normal", attribute: "mind" });
      const updates = (await store.load()).events.filter((e) => e.type === "quest.updated");
      expect(updates).toHaveLength(1);
      expect(updates[0].data).toEqual({ title: "New" });
    });

    it("creates no event without a change", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const id = await s.create({ title: "Q", difficulty: "easy" });
      await s.update(id, { title: " Q ", difficulty: "easy" });
      expect((await store.load()).events.filter((e) => e.type === "quest.updated")).toHaveLength(0);
    });

    it("rejects an empty title and keeps the other changes", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const id = await s.create({ title: "Q", difficulty: "easy" });
      await s.update(id, { title: "   ", difficulty: "hard" });
      const q = s.state().quests.get(id)!;
      expect(q.title).toBe("Q");
      expect(q.difficulty).toBe("hard");
    });

    it("ignores unknown quests", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      await s.update("does-not-exist", { title: "X" });
      expect((await store.load()).events).toHaveLength(0);
    });
  });

  it("makes an existing quest recurring without replacing it", async () => {
    const s = await AppService.open(new InMemoryEventStore(), () => new Date(2027, 0, 10, 12).getTime());
    const q = await s.create({ title: "Filter", difficulty: "easy", due: "2027-01-12" });
    const tpl = (await s.makeRecurring(q, { every: 1, unit: "month", anchor: "calendar" }))!;
    let st = s.state();
    expect(st.quests.get(q)?.template).toBe(tpl);
    expect(st.quests.get(q)?.deleted).toBe(false);
    expect(st.quests.size).toBe(1); // no additional occurrence
    await s.complete(q);
    st = s.state();
    expect(st.quests.get(`${tpl}:2`)?.due).toBe("2027-02-12");
    // Not possible again, nor without due date
    expect(await s.makeRecurring(q, { every: 1, unit: "month", anchor: "calendar" })).toBeNull();
    const plain = await s.create({ title: "Without", difficulty: "easy" });
    expect(await s.makeRecurring(plain, { every: 1, unit: "week", anchor: "calendar" })).toBeNull();
  });

  describe("campaigns", () => {
    it("creates a campaign and quests with predecessor", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const c = (await s.createCampaign({ title: " Move ", color: "teal" }))!;
      const a = (await s.createCampaignQuest(c, { title: "Boxes", difficulty: "easy", attribute: "body" }, null))!;
      const b = (await s.createCampaignQuest(c, { title: "Pack", difficulty: "normal", attribute: "body" }, a))!;
      const st = s.state();
      expect(st.campaigns.get(c)).toMatchObject({ title: "Move", active: false });
      expect(st.quests.get(b)).toMatchObject({ campaign: c, after: a });
    });

    it("rejects a predecessor that would form a cycle", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const c = (await s.createCampaign({ title: "K", color: "red" }))!;
      const a = (await s.createCampaignQuest(c, { title: "A", difficulty: "easy", attribute: "mind" }, null))!;
      const b = (await s.createCampaignQuest(c, { title: "B", difficulty: "easy", attribute: "mind" }, a))!;
      await s.setPredecessor(a, b);
      expect(s.state().quests.get(a)!.after).toBeNull();
      await s.setPredecessor(b, null);
      expect(s.state().quests.get(b)!.after).toBeNull();
    });

    it("creates planned campaigns, whose quests cannot be completed yet", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const c = (await s.createCampaign({ title: "Later", color: "red" }))!;
      const q = (await s.createCampaignQuest(c, { title: "Q", difficulty: "easy", attribute: "mind" }, null))!;
      expect(s.state().campaigns.get(c)?.active).toBe(false);
      await expect(s.complete(q)).rejects.toMatchObject({ code: "campaignPlanned" });
      await expect(s.setSkygate(c)).rejects.toMatchObject({ code: "campaignNotActive" });
      const empty = (await s.createCampaign({ title: "Empty", color: "red" }))!;
      await expect(s.activateCampaign(empty)).rejects.toMatchObject({ code: "campaignEmpty" });
      await s.activateCampaign(c);
      await s.complete(q);
      expect(s.state().quests.get(q)?.completedAt).not.toBeNull();
    });

    it("limits active campaigns to four besides the Cloud Gate campaign", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const make = async (title: string, skygate = false) => {
        const id = (await s.createCampaign({ title, color: "red" }))!;
        await s.createCampaignQuest(id, { title: "Q", difficulty: "easy", attribute: "mind" }, null);
        await s.activateCampaign(id, skygate);
        return id;
      };
      const ids = [];
      for (const n of ["1", "2", "3", "4"]) ids.push(await make(n));
      // Any number of planned campaigns
      const planned = (await s.createCampaign({ title: "5", color: "red" }))!;
      await s.createCampaignQuest(planned, { title: "Q", difficulty: "easy", attribute: "mind" }, null);
      await expect(s.activateCampaign(planned)).rejects.toMatchObject({ code: "campaignLimit" });
      const sky = await make("Cloud Gate", true);
      expect(s.state().profile.skygate).toBe(sky);
      // A sixth one cannot come in as skygate: the previous skygate would be the fifth regular one
      await expect(s.activateCampaign(planned, true)).rejects.toMatchObject({ code: "campaignLimit" });
      // Giving up the skygate would make it the fifth regular campaign
      await expect(s.setSkygate(null)).rejects.toMatchObject({ code: "campaignLimit" });
      // Moving it to one of the four works: still four regular ones
      await s.setSkygate(ids[0]);
      expect(s.state().profile.skygate).toBe(ids[0]);
    });

    it("checks the limit when restoring, and keeps completed campaigns unchanged", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const quest = (c: string) => s.createCampaignQuest(c, { title: "Q", difficulty: "easy", attribute: "mind" }, null);
      const make = async (title: string) => {
        const id = (await s.createCampaign({ title, color: "red" }))!;
        await quest(id);
        await s.activateCampaign(id);
        return id;
      };
      const first = (await s.createCampaign({ title: "1", color: "red" }))!;
      const q = (await quest(first))!;
      await s.activateCampaign(first);
      await s.complete(q); // completed, no longer running
      const gone = await make("gone");
      await s.deleteCampaign(gone);
      for (const n of ["2", "3", "4", "5"]) await make(n);
      await expect(s.restoreCampaign(gone)).rejects.toMatchObject({ code: "campaignLimit" });
      await expect(
        s.createCampaignQuest(first, { title: "New", difficulty: "easy", attribute: "mind" }, null),
      ).rejects.toMatchObject({ code: "campaignCompleted" });
      await expect(s.updateCampaign(first, { title: "Other" })).rejects.toMatchObject({ code: "campaignCompleted" });
      await expect(s.update(q, { title: "Other" })).rejects.toMatchObject({ code: "campaignCompleted" });
    });

    it("offers no completed quest as predecessor", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const c = (await s.createCampaign({ title: "K", color: "red" }))!;
      const a = (await s.createCampaignQuest(c, { title: "A", difficulty: "easy", attribute: "mind" }, null))!;
      const b = (await s.createCampaignQuest(c, { title: "B", difficulty: "easy", attribute: "mind" }, null))!;
      await s.activateCampaign(c);
      await s.complete(a);
      await s.setPredecessor(b, a);
      expect(s.state().quests.get(b)!.after).toBeNull();
      const n = (await s.createCampaignQuest(c, { title: "N", difficulty: "easy", attribute: "mind" }, a))!;
      expect(s.state().quests.get(n)!.after).toBeNull();
    });

    it("sets the Cloud Gate campaign", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      const c = (await s.createCampaign({ title: "Cloud Gate", color: "yellow" }))!;
      await s.createCampaignQuest(c, { title: "Q", difficulty: "easy", attribute: "mind" }, null);
      await s.activateCampaign(c);
      await s.setSkygate(c);
      expect(s.state().profile.skygate).toBe(c);
    });
  });

  describe("rewards", () => {
    it("claims a campaign reward once the campaign is completed, only once", async () => {
      const store = new InMemoryEventStore();
      const s = await AppService.open(store);
      const c = (await s.createCampaign({ title: "Move", color: "teal" }))!;
      const q = (await s.createCampaignQuest(c, { title: "Q", difficulty: "easy", attribute: "mind" }, null))!;
      await s.activateCampaign(c);
      const r = (await s.createReward({ title: " Eat out ", target: "campaign", campaign: c, level: 1, every: null }))!;
      expect(s.state().rewards.get(r)?.title).toBe("Eat out");
      await s.claimReward(r); // not ready yet
      await s.complete(q);
      await s.claimReward(r);
      await s.claimReward(r);
      expect((await store.load()).events.filter((e) => e.type === "reward.claimed")).toHaveLength(1);
    });

    it("rejects invalid levels and changes only level and recurrence of level rewards", async () => {
      const s = await AppService.open(new InMemoryEventStore());
      expect(await s.createReward({ title: "X", target: "character", level: 0, every: null })).toBeNull();
      expect(await s.createReward({ title: "X", target: "attribute", level: 2, every: null })).toBeNull();
      const r = (await s.createReward({ title: "Book", target: "attribute", attribute: "knowledge", level: 2, every: null }))!;
      await s.updateReward(r, { level: 3, every: 2 });
      expect(s.state().rewards.get(r)).toMatchObject({ attribute: "knowledge", level: 3, every: 2 });
      await s.updateReward(r, { every: null });
      expect(s.state().rewards.get(r)?.every).toBeNull();
    });
  });

  it("does not apply an event if storing fails", async () => {
    const store = new InMemoryEventStore();
    const service = await AppService.open(store);
    store.append = async () => {
      throw new Error("Disk full");
    };
    await expect(service.create({ title: "Q", difficulty: "normal" })).rejects.toThrow();
    expect(service.state().quests.size).toBe(0);
  });
});
