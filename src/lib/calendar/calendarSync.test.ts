import { beforeAll, describe, expect, it, vi } from "vitest";
import { AppService } from "../app/appService";
import { InMemoryEventStore } from "../storage/eventStore";
import { CalendarConflict, syncCalendar, type CalendarState, type CalendarTransport } from "./calendarSync";
import { itemName, parseIcs, seriesName } from "./ical";

beforeAll(() => {
  vi.stubEnv("TZ", "Europe/Berlin");
});

/** In-memory calendar with ETags like a CalDAV server */
class FakeCalendar implements CalendarTransport {
  items = new Map<string, { content: string; etag: string }>();
  private n = 0;
  private nextEtag() {
    return `"e${++this.n}"`;
  }
  async list() {
    return [...this.items].filter(([name]) => name.startsWith("dojoday-")).map(([name, i]) => ({ name, etag: i.etag }));
  }
  async get(name: string) {
    const i = this.items.get(name);
    return i ? { content: i.content, etag: i.etag } : null;
  }
  async put(name: string, content: string, etag: string | null) {
    const cur = this.items.get(name);
    if (etag === null ? cur : cur?.etag !== etag) throw new CalendarConflict(name);
    const next = this.nextEtag();
    this.items.set(name, { content, etag: next });
    return { etag: next };
  }
  async delete(name: string, etag: string | null) {
    const cur = this.items.get(name);
    if (cur && etag !== null && cur.etag !== etag) throw new CalendarConflict(name);
    this.items.delete(name);
  }
  /** Change made by a calendar app */
  edit(name: string, change: (ics: string) => string) {
    const i = this.items.get(name)!;
    this.items.set(name, { content: change(i.content), etag: this.nextEtag() });
  }
}

async function setup() {
  const app = await AppService.open(new InMemoryEventStore(), () => new Date(2027, 0, 10, 12).getTime());
  const cal = new FakeCalendar();
  const state: CalendarState = { calendar: "test", items: {} };
  const run = () => syncCalendar(app, cal, state, new Date(2027, 0, 10, 12));
  return { app, cal, state, run };
}

describe("calendar sync", () => {
  it("writes quests and JDIs with a date, nothing else", async () => {
    const { app, cal, run } = await setup();
    const q = await app.create({ title: "Taxes", difficulty: "normal", due: "2027-03-01" });
    await app.create({ title: "No date", difficulty: "easy" });
    const jdi = (await app.createJdi("Short"))!;
    await app.update(jdi, { scheduled: "2027-02-01T09:00" });
    const r = await run();
    expect(r.written).toBe(2);
    expect([...cal.items.keys()].sort()).toEqual([itemName(q), itemName(jdi)].sort());
    // A second run without changes writes nothing
    expect((await run()).written).toBe(0);
  });

  it("rewrites after a change and marks completed ones", async () => {
    const { app, cal, run } = await setup();
    const q = await app.create({ title: "Taxes", difficulty: "normal", due: "2027-03-01" });
    await run();
    await app.complete(q);
    expect((await run()).written).toBe(1);
    expect(parseIcs(cal.items.get(itemName(q))!.content)?.title).toBe("Taxes");
    expect(cal.items.get(itemName(q))!.content).toContain("SUMMARY:✓ Taxes");
  });

  it("applies moving and renaming from the calendar", async () => {
    const { app, cal, run } = await setup();
    const q = await app.create({ title: "Taxes", difficulty: "normal", due: "2027-03-01" });
    await run();
    cal.edit(itemName(q), (ics) =>
      ics
        .replace("SUMMARY:Taxes", "SUMMARY:Tax return")
        .replace("DTSTART;VALUE=DATE:20270301", "DTSTART;VALUE=DATE:20270305")
        .replace("DTEND;VALUE=DATE:20270302", "DTEND;VALUE=DATE:20270306"),
    );
    const r = await run();
    expect(r.imported).toBe(1);
    expect(app.state().quests.get(q)).toMatchObject({ title: "Tax return", due: "2027-03-05" });
  });

  it("removes the dates when the entry was deleted or cancelled", async () => {
    const { app, cal, run } = await setup();
    const a = await app.create({ title: "A", difficulty: "easy", due: "2027-03-01" });
    const b = await app.create({ title: "B", difficulty: "easy", scheduled: "2027-03-02", due: "2027-03-04" });
    await run();
    cal.items.delete(itemName(a));
    cal.edit(itemName(b), (ics) => ics.replace("END:VEVENT", "STATUS:CANCELLED\r\nEND:VEVENT"));
    await run();
    expect(app.state().quests.get(a)).toMatchObject({ due: null, scheduled: null });
    expect(app.state().quests.get(b)).toMatchObject({ due: null, scheduled: null });
    // The cancelled entry is removed because the quest no longer has a date
    expect(cal.items.has(itemName(b))).toBe(false);
  });

  it("does not recreate a completed entry deleted in the calendar", async () => {
    const { app, cal, run } = await setup();
    const q = await app.create({ title: "Q", difficulty: "easy", due: "2027-03-01" });
    await app.complete(q);
    await run();
    cal.items.delete(itemName(q));
    await run();
    await run();
    expect(cal.items.has(itemName(q))).toBe(false);
  });

  it("deletes entries of deleted quests and removed dates", async () => {
    const { app, cal, run } = await setup();
    const a = await app.create({ title: "A", difficulty: "easy", due: "2027-03-01" });
    const b = await app.create({ title: "B", difficulty: "easy", due: "2027-03-01" });
    await run();
    await app.delete(a);
    await app.update(b, { due: null });
    expect((await run()).deleted).toBe(2);
    expect(cal.items.size).toBe(0);
  });

  it("shows locked campaign quests only once unlocked", async () => {
    const { app, cal, run } = await setup();
    const c = (await app.createCampaign({ title: "K", color: "red", reward: "" }))!;
    const fields = { difficulty: "easy" as const, attribute: "mind" as const, due: "2027-03-01" };
    const first = (await app.createCampaignQuest(c, { title: "Before", ...fields }, null))!;
    const second = (await app.createCampaignQuest(c, { title: "Then", ...fields }, first))!;
    await run();
    expect(cal.items.has(itemName(second))).toBe(false);
    await app.complete(first);
    await run();
    expect(cal.items.has(itemName(second))).toBe(true);
  });

  it("leaves entries from other sources untouched", async () => {
    const { app, cal, run } = await setup();
    cal.items.set("fremd.ics", { content: "BEGIN:VCALENDAR\r\nEND:VCALENDAR", etag: '"x"' });
    await app.create({ title: "Q", difficulty: "easy", due: "2027-03-01" });
    await run();
    expect(cal.items.get("fremd.ics")?.etag).toBe('"x"');
  });

  it("does not overwrite a concurrent change in the calendar", async () => {
    const { app, cal, state, run } = await setup();
    const q = await app.create({ title: "Q", difficulty: "easy", due: "2027-03-01" });
    await run();
    // The calendar app changes the entry; the app does not know the new ETag yet
    cal.edit(itemName(q), (ics) => ics.replace("SUMMARY:Q", "SUMMARY:In the calendar"));
    const stale = cal.items.get(itemName(q))!.etag;
    await app.update(q, { title: "In the app" });
    // First run: the calendar change is applied (and wins), then written again
    await run();
    expect(app.state().quests.get(q)?.title).toBe("In the calendar");
    expect(state.items[q].etag).not.toBe(stale);
  });

  describe("series", () => {
    async function withSeries(anchor: "calendar" | "completion" = "calendar") {
      const env = await setup();
      const tpl = (await env.app.createRecurring({
        title: "Watering",
        difficulty: "easy",
        attribute: "craft",
        every: 1,
        unit: "week",
        anchor,
        start: "2027-01-12",
      }))!;
      return { ...env, tpl };
    }

    it("writes the current occurrence as an entry and future ones as a series", async () => {
      const { cal, run, tpl } = await withSeries();
      await run();
      expect(cal.items.has(itemName(`${tpl}:1`))).toBe(true);
      const series = cal.items.get(seriesName(tpl))!.content;
      expect(series).toContain("RRULE:FREQ=WEEKLY;COUNT=51");
      expect(series).toContain("DTSTART;VALUE=DATE:20270119");
    });

    it("writes no series for 'from completion'", async () => {
      const { cal, run, tpl } = await withSeries("completion");
      await run();
      expect(cal.items.has(seriesName(tpl))).toBe(false);
      expect(cal.items.has(itemName(`${tpl}:1`))).toBe(true);
    });

    it("skips a single date of the series deleted in the calendar", async () => {
      const { app, cal, run, tpl } = await withSeries();
      await run();
      cal.edit(seriesName(tpl), (ics) => ics.replace("END:VEVENT", "EXDATE;VALUE=DATE:20270126\r\nEND:VEVENT"));
      await run();
      expect(app.state().templates.get(tpl)?.skipped).toEqual([3]);
      // After completing #1 comes #2, then #3 is skipped
      await app.complete(`${tpl}:1`);
      await app.complete(`${tpl}:2`);
      expect(app.state().quests.get(`${tpl}:4`)?.due).toBe("2027-02-02");
      expect(app.state().quests.has(`${tpl}:3`)).toBe(false);
    });

    it("skips an already created occurrence if its deletion arrives later", async () => {
      const { app, cal, run, tpl } = await withSeries();
      await run();
      // The calendar app deletes the date on Jan 19 (occurrence 2) …
      cal.edit(seriesName(tpl), (ics) => ics.replace("END:VEVENT", "EXDATE;VALUE=DATE:20270119\r\nEND:VEVENT"));
      // … while in the app #1 is completed before the next sync, which creates #2
      await app.complete(`${tpl}:1`);
      expect(app.state().quests.get(`${tpl}:2`)?.deleted).toBe(false);
      await run();
      expect(app.state().quests.get(`${tpl}:2`)?.deleted).toBe(true);
      expect(app.state().quests.get(`${tpl}:3`)?.due).toBe("2027-01-26");
      expect(cal.items.has(itemName(`${tpl}:2`))).toBe(false);
    });

    it("skips the current occurrence when it is deleted in the calendar", async () => {
      const { app, cal, run, tpl } = await withSeries();
      await run();
      cal.items.delete(itemName(`${tpl}:1`));
      await run();
      expect(app.state().quests.get(`${tpl}:1`)?.deleted).toBe(true);
      expect(app.state().quests.get(`${tpl}:2`)?.due).toBe("2027-01-19");
      // The series now starts after #2
      expect(cal.items.get(seriesName(tpl))!.content).toContain("DTSTART;VALUE=DATE:20270126");
    });

    it("ends the series when it is deleted in the calendar", async () => {
      const { app, cal, run, tpl } = await withSeries();
      await run();
      cal.items.delete(seriesName(tpl));
      await run();
      expect(app.state().templates.get(tpl)?.ended).toBe(true);
      expect(cal.items.has(seriesName(tpl))).toBe(false);
    });
  });
});
