import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Quest } from "../domain/quests";
import ICAL from "ical.js";
import { calendarDue, type RecurringTemplate } from "../domain/recurring";
import {
  buildIcs,
  buildSeriesIcs,
  changesFromCalendar,
  entryFor,
  excludedIndices,
  fingerprint,
  itemName,
  parseIcs,
  seriesDays,
  seriesLastDay,
  seriesEntryFor,
} from "./ical";

// Fixed time zone so conversions are the same everywhere (Node reads TZ at runtime)
beforeAll(() => {
  vi.stubEnv("TZ", "Europe/Berlin");
});

const quest = (over: Partial<Quest>) =>
  ({
    id: "0190-abc",
    kind: "quest",
    title: "Taxes",
    due: null,
    scheduled: null,
    completedAt: null,
    deleted: false,
    campaign: null,
    template: null,
    ...over,
  }) as Quest;

describe("desired entry", () => {
  it("builds safe names", () => {
    expect(itemName("0190-abc:3")).toBe("dojoday-0190-abc_3.ics");
  });

  it("creates no entry without a date", () => {
    expect(entryFor(quest({}))).toBeNull();
  });

  it("makes a day without time all-day", () => {
    expect(entryFor(quest({ due: "2027-03-01" }))).toMatchObject({ fields: "due", allDay: true, start: "2027-03-01", end: "2027-03-01" });
  });

  it("gives a single date with time 30 minutes", () => {
    expect(entryFor(quest({ scheduled: "2027-03-01T23:45" }))).toMatchObject({
      fields: "scheduled",
      allDay: false,
      start: "2027-03-01T23:45",
      end: "2027-03-02T00:15",
    });
  });

  it("runs from scheduled to due", () => {
    expect(entryFor(quest({ scheduled: "2027-03-01", due: "2027-03-05" }))).toMatchObject({
      fields: "both",
      allDay: true,
      start: "2027-03-01",
      end: "2027-03-05",
    });
    expect(entryFor(quest({ scheduled: "2027-03-01", due: "2027-03-05T12:00" }))).toMatchObject({
      fields: "both",
      allDay: false,
      start: "2027-03-01T00:00",
      end: "2027-03-05T12:00",
    });
    expect(entryFor(quest({ scheduled: "2027-03-01T08:00", due: "2027-03-05" }))).toMatchObject({
      end: "2027-03-05T23:59",
    });
  });

  it("takes only the due date if due is before scheduled", () => {
    expect(entryFor(quest({ scheduled: "2027-03-09", due: "2027-03-05" }))).toMatchObject({ fields: "due", start: "2027-03-05" });
  });

  it("marks completed ones with a check mark", () => {
    const e = entryFor(quest({ due: "2027-03-01", completedAt: "x" }))!;
    expect(e.done).toBe(true);
    expect(buildIcs(e, new Date())).toContain("SUMMARY:✓ Taxes");
    expect(fingerprint(e)).not.toBe(fingerprint({ ...e, done: false }));
  });
});

describe("writing and reading", () => {
  it("reads a written entry back unchanged", () => {
    for (const q of [
      quest({ due: "2027-03-01" }),
      quest({ scheduled: "2027-03-01", due: "2027-03-05" }),
      quest({ due: "2027-07-15T10:00" }),
      quest({ scheduled: "2027-03-01T08:00", due: "2027-03-05T12:30", title: "With, comma; and semicolon" }),
    ]) {
      const e = entryFor(q)!;
      const p = parseIcs(buildIcs(e, new Date()))!;
      expect(p).toMatchObject({ questId: q.id, title: q.title, allDay: e.allDay, start: e.start, end: e.end, cancelled: false });
      expect(changesFromCalendar(p, e)).toEqual({});
    }
  });

  it("writes all-day ends exclusively", () => {
    const ics = buildIcs(entryFor(quest({ scheduled: "2027-03-01", due: "2027-03-05" }))!, new Date());
    expect(ics).toContain("DTSTART;VALUE=DATE:20270301");
    expect(ics).toContain("DTEND;VALUE=DATE:20270306");
  });

  it("converts times with a time zone to local time, even without an included definition", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:x",
      "DTSTART;TZID=America/New_York:20270715T100000",
      "DTEND:20270715T150000Z",
      "SUMMARY:✓ Moved",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const p = parseIcs(ics)!;
    expect(p.start).toBe("2027-07-15T16:00"); // 10:00 New York (EDT) = 16:00 Berlin (CEST)
    expect(p.end).toBe("2027-07-15T17:00");
    expect(p.title).toBe("Moved");
  });

  it("recognizes cancelled entries", () => {
    const ics = buildIcs(entryFor(quest({ due: "2027-03-01" }))!, new Date()).replace("END:VEVENT", "STATUS:CANCELLED\r\nEND:VEVENT");
    expect(parseIcs(ics)?.cancelled).toBe(true);
  });
});

describe("feedback from the calendar", () => {
  const parsedFrom = (q: Quest) => parseIcs(buildIcs(entryFor(q)!, new Date()))!;

  it("applies title and moved due date", () => {
    const before = entryFor(quest({ due: "2027-03-01" }))!;
    const p = { ...parsedFrom(quest({ due: "2027-03-01" })), title: "Tax return", start: "2027-03-04", end: "2027-03-04" };
    expect(changesFromCalendar(p, before)).toEqual({ title: "Tax return", due: "2027-03-04" });
  });

  it("turns an extended all-day date into scheduled and due", () => {
    const before = entryFor(quest({ due: "2027-03-01" }))!;
    const p = { ...parsedFrom(quest({ due: "2027-03-01" })), start: "2027-03-01", end: "2027-03-03" };
    expect(changesFromCalendar(p, before)).toEqual({ scheduled: "2027-03-01", due: "2027-03-03" });
  });

  it("keeps 'without time' at 0:00 and 23:59", () => {
    const q = quest({ scheduled: "2027-03-01", due: "2027-03-05T12:00" });
    const before = entryFor(q)!;
    const p = { ...parsedFrom(q), start: "2027-03-02T00:00", end: "2027-03-06T12:00" };
    expect(changesFromCalendar(p, before)).toEqual({ scheduled: "2027-03-02", due: "2027-03-06T12:00" });
  });

  it("applies a new time of a single date", () => {
    const q = quest({ due: "2027-03-01T10:00" });
    const p = { ...parsedFrom(q), start: "2027-03-01T14:00", end: "2027-03-01T14:30" };
    expect(changesFromCalendar(p, entryFor(q)!)).toEqual({ due: "2027-03-01T14:00" });
  });

  it("removes the dates on cancellation", () => {
    const q = quest({ due: "2027-03-01" });
    expect(changesFromCalendar({ ...parsedFrom(q), cancelled: true }, entryFor(q)!)).toEqual({ due: null, scheduled: null });
  });
});

describe("series", () => {
  const tpl = (over: Partial<RecurringTemplate> = {}): RecurringTemplate => ({
    id: "T",
    title: "Rent",
    difficulty: "easy",
    attribute: "mind",
    every: 1,
    unit: "month",
    anchor: "calendar",
    start: "2027-01-31",
    ended: false,
    floor: 0,
    skipped: [],
    first: null,
    ...over,
  });
  const occ = (k: number) => quest({ id: `T:${k}`, template: "T", due: null });
  const map = (...qs: Quest[]) => new Map(qs.map((q) => [q.id, q]));

  /** Days on which a calendar shows the series (expanded by ical.js) */
  function expand(ics: string, n: number): string[] {
    const ev = new ICAL.Event(new ICAL.Component(ICAL.parse(ics)).getFirstSubcomponent("vevent")!);
    const it = ev.iterator();
    const out: string[] = [];
    for (let t = it.next(); t && out.length < n; t = it.next()) out.push(t.toString().slice(0, 10));
    return out;
  }

  it("starts after the newest occurrence and limits the count", () => {
    const e = seriesEntryFor(tpl(), map(occ(1)))!;
    expect(e).toMatchObject({ firstIndex: 2, start: "2027-02-28", count: 23 });
    expect(seriesEntryFor(tpl({ unit: "year" }), map(occ(1)))!.count).toBe(4);
    expect(seriesEntryFor(tpl({ unit: "day" }), map(occ(1)))!.count).toBe(89);
  });

  it("gives no series date for 'from completion' and ended series", () => {
    expect(seriesEntryFor(tpl({ anchor: "completion" }), map(occ(1)))).toBeNull();
    expect(seriesEntryFor(tpl({ ended: true }), map(occ(1)))).toBeNull();
  });

  it("shows the same days in the calendar as DojoDay, also at the end of the month", () => {
    for (const t of [tpl(), tpl({ start: "2027-01-30" }), tpl({ unit: "year", start: "2028-02-29" }), tpl({ unit: "week", every: 2, start: "2027-01-05T07:30" })]) {
      const e = seriesEntryFor(t, map(occ(1)))!;
      const days = expand(buildSeriesIcs(e, new Date()), 6);
      const expected = Array.from({ length: Math.min(6, e.count) }, (_, i) => calendarDue(t, e.firstIndex + i).slice(0, 10));
      expect(days).toEqual(expected);
    }
  });

  it("treats monthly from the 29th as the last day of the month", () => {
    const t = tpl({ start: "2027-01-29" });
    const e = seriesEntryFor(t, map(occ(1)))!;
    expect(e.rrule).toBe("FREQ=MONTHLY;INTERVAL=1;COUNT=23;BYMONTHDAY=-1");
    expect(expand(buildSeriesIcs(e, new Date()), 3)).toEqual(["2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(seriesEntryFor(tpl({ unit: "year", start: "2028-02-29" }), map(occ(1)))!.rrule).toContain("BYMONTH=2;BYMONTHDAY=-1");
  });

  it("uses one rule up to the 28th", () => {
    const t = tpl({ start: "2027-01-15" });
    const e = seriesEntryFor(t, map(occ(1)))!;
    expect(e.rrule).toBe("FREQ=MONTHLY;INTERVAL=1;COUNT=23");
    expect(excludedIndices(e, t, seriesDays(buildSeriesIcs(e, new Date()), seriesLastDay(e, t))!)).toEqual([]);
  });

  it("leaves out skipped dates and reads back deleted single dates", () => {
    const t = tpl({ skipped: [3] });
    const e = seriesEntryFor(t, map(occ(1)))!;
    const ics = buildSeriesIcs(e, new Date());
    expect(expand(ics, 3)).toEqual(["2027-02-28", "2027-04-30", "2027-05-31"]);
    // The calendar app additionally deletes Apr 30 (EXDATE) and cancels May 31
    const edited = ics
      .replace("END:VEVENT", "EXDATE;VALUE=DATE:20270430\r\nEND:VEVENT")
      .replace(
        "END:VCALENDAR",
        "BEGIN:VEVENT\r\nUID:dojoday-series-T@de.drya.dojoday\r\nDTSTAMP:20270101T000000Z\r\nRECURRENCE-ID;VALUE=DATE:20270531\r\nDTSTART;VALUE=DATE:20270531\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\nEND:VCALENDAR",
      );
    const present = seriesDays(edited, seriesLastDay(e, t))!;
    expect(excludedIndices(e, t, present).sort()).toEqual([3, 4, 5]);
  });

  it("recognizes a deleted first date with a moved start", () => {
    const t = tpl({ start: "2027-01-15" });
    const e = seriesEntryFor(t, map(occ(1)))!; // from Feb 15, 23 dates
    // Some calendar apps move the start and count down when the first date is deleted
    const ics = buildSeriesIcs(e, new Date())
      .replace("DTSTART;VALUE=DATE:20270215", "DTSTART;VALUE=DATE:20270315")
      .replace("DTEND;VALUE=DATE:20270216", "DTEND;VALUE=DATE:20270316")
      .replace("COUNT=23", "COUNT=22");
    expect(excludedIndices(e, t, seriesDays(ics, seriesLastDay(e, t))!)).toEqual([2]);
  });

  it("applies nothing if the whole series was moved", () => {
    const t = tpl({ start: "2027-01-15" });
    const e = seriesEntryFor(t, map(occ(1)))!;
    const ics = buildSeriesIcs(e, new Date())
      .replace("DTSTART;VALUE=DATE:20270215", "DTSTART;VALUE=DATE:20270216")
      .replace("DTEND;VALUE=DATE:20270216", "DTEND;VALUE=DATE:20270217");
    expect(excludedIndices(e, t, seriesDays(ics, seriesLastDay(e, t))!)).toEqual([]);
  });
});
