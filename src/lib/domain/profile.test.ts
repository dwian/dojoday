import { describe, expect, it } from "vitest";
import { createEvent, PROFILE_ENTITY, type AnyEvent } from "./events";
import { initialHlc, tick } from "./hlc";
import { projectProfile } from "./profile";

describe("projectProfile", () => {
  it("has no salutation without events", () => {
    expect(projectProfile([]).salutation).toBeNull();
  });

  it("takes the most recently set salutation", () => {
    let h = initialHlc("a");
    h = tick(h, 1000);
    const e1 = createEvent("profile.updated", PROFILE_ENTITY, { salutation: "m" }, h) as AnyEvent;
    h = tick(h, 2000);
    const e2 = createEvent("profile.updated", PROFILE_ENTITY, { salutation: "d" }, h) as AnyEvent;
    expect(projectProfile([e2, e1]).salutation).toBe("d");
  });

  it("keeps the supervision settings and when the supervision was switched on", () => {
    let h = initialHlc("a");
    const ev = (wall: number, data: object) => {
      h = tick(h, wall);
      return createEvent("profile.updated", PROFILE_ENTITY, data, h) as AnyEvent;
    };
    const win = { days: [5], start: "10:00", minutes: 120 };
    const events = [
      ev(1000, { overdue: { mode: "supervision", windows: [win, { days: [9], start: "x", minutes: 0 }] } }),
      ev(2000, { overdue: { mode: "supervision", windows: [win, win] } }),
    ];
    let p = projectProfile(events);
    expect(p.overdue).toEqual({ mode: "supervision", windows: [win, win] });
    expect(p.supervisionSince).toBe(1000);
    p = projectProfile([...events, ev(3000, { overdue: { mode: "show", windows: [] } })]);
    expect(p.supervisionSince).toBeNull();
  });
});
