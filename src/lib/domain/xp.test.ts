import { describe, expect, it } from "vitest";
import {
  attributeLevel,
  attributeXpForLevel,
  levelFromXp,
  levelTitleKey,
  lockedAttributes,
  lowestAttributes,
  ritualXp,
  streakMultiplier,
  totalXpForLevel,
  xpForLevel,
  xpToNextLevel,
} from "./xp";

describe("level curve base × Fibonacci", () => {
  it("computes the XP per level", () => {
    expect(xpForLevel(0)).toBe(0);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => xpForLevel(n))).toEqual([
      500, 1000, 1500, 2500, 4000, 6500, 10500, 17000,
    ]);
  });

  it("sums the XP up to a level", () => {
    expect(totalXpForLevel(3)).toBe(500 + 1000 + 1500);
    expect(totalXpForLevel(8)).toBe(43500);
  });

  it("determines the level from the total XP", () => {
    expect(levelFromXp(0)).toBe(0);
    expect(levelFromXp(499)).toBe(0);
    expect(levelFromXp(500)).toBe(1);
    expect(levelFromXp(1499)).toBe(1);
    expect(levelFromXp(1500)).toBe(2);
    expect(levelFromXp(3000)).toBe(3);
    expect(levelFromXp(43499)).toBe(7);
    expect(levelFromXp(43500)).toBe(8);
  });

  it("computes the missing XP up to the next level", () => {
    expect(xpToNextLevel(0)).toBe(500);
    expect(xpToNextLevel(600)).toBe(900);
  });

  it("stays finite for very large values", () => {
    expect(levelFromXp(Number.MAX_SAFE_INTEGER)).toBeLessThanOrEqual(100);
  });
});

describe("level curve of the attributes", () => {
  it("is linear: thresholds at 500, 1000, 1500 XP", () => {
    expect(attributeLevel(0)).toBe(0);
    expect(attributeLevel(499)).toBe(0);
    expect(attributeLevel(500)).toBe(1);
    expect(attributeLevel(999)).toBe(1);
    expect(attributeLevel(1000)).toBe(2);
    expect(attributeLevel(1500)).toBe(3);
    expect(attributeXpForLevel(4)).toBe(2000);
  });
});

describe("lock on one-sided progress", () => {
  const xp = (body: number, rest = 0) => ({ body, mind: rest, charisma: rest, craft: rest, knowledge: rest });

  it("locks only from a gap of five levels", () => {
    expect(lockedAttributes(xp(2499))).toEqual([]); // level 4 vs 0
    expect(lockedAttributes(xp(2500))).toEqual(["body"]); // level 5 vs 0
    expect(lockedAttributes(xp(2999, 500))).toEqual([]); // level 5 vs 1
    expect(lockedAttributes(xp(3000, 500))).toEqual(["body"]); // level 6 vs 1
  });

  it("names the attributes with the lowest level", () => {
    expect(lowestAttributes({ body: 2500, mind: 500, charisma: 0, craft: 0, knowledge: 900 })).toEqual([
      "charisma",
      "craft",
    ]);
  });
});

describe("streak bonus of rituals", () => {
  it("follows 1 + √streak × 0.1", () => {
    expect(streakMultiplier(1)).toBeCloseTo(1.1);
    expect(streakMultiplier(4)).toBeCloseTo(1.2);
    expect(streakMultiplier(25)).toBeCloseTo(1.5);
  });

  it("is capped at double", () => {
    expect(streakMultiplier(100)).toBe(2);
    expect(streakMultiplier(10_000)).toBe(2);
  });

  it("returns rounded XP per performance", () => {
    expect(ritualXp("normal", 1)).toBe(22);
    expect(ritualXp("normal", 9)).toBe(26);
    expect(ritualXp("normal", 100)).toBe(40);
    expect(ritualXp("trivial", 1)).toBe(6); // 5 × 1.1 = 5.5 → 6
  });

  it("rewards one long streak more than two short ones of the same total length", () => {
    const total = (from: number, to: number) => {
      let sum = 0;
      for (let d = from; d <= to; d++) sum += ritualXp("normal", d);
      return sum;
    };
    expect(total(1, 20)).toBeGreaterThan(2 * total(1, 10));
  });
});

describe("titles", () => {
  it("returns keys for levels 0–8 and dan grades from level 9", () => {
    expect(levelTitleKey(0)).toEqual({ key: "title.0" });
    expect(levelTitleKey(8)).toEqual({ key: "title.8" });
    expect(levelTitleKey(9)).toEqual({ key: "title.dan", dan: 1 });
    expect(levelTitleKey(11)).toEqual({ key: "title.dan", dan: 3 });
  });
});
