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
});
