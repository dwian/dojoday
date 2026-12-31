import { describe, expect, it } from "vitest";
import { IntlMessageFormat } from "intl-messageformat";
import { SALUTATIONS } from "../domain/events";
import { de, type MessageKey } from "./de";
import { en } from "./en";
import { systemLocale } from "./locale";
import { createTranslator } from "./translator";

describe("German texts", () => {
  it("are all valid ICU MessageFormat", () => {
    for (const [key, text] of Object.entries(de)) {
      expect(() => new IntlMessageFormat(text, "de"), key).not.toThrow();
    }
  });

  it("can be formatted for every salutation", () => {
    for (const s of SALUTATIONS) {
      const t = createTranslator("de", de, s);
      for (const key of Object.keys(de) as MessageKey[]) {
        expect(() => t(key, { xp: 1, level: 1, dan: 1, count: 1, message: "x", time: new Date(), min: 12, url: "u", user: "u", code: "C", next: 1, gap: 5, attributes: "A", times: 2, frequency: "yearly", streak: 1, done: 1, date: "1.1.", field: "F", when: "heute", n: 2, rhythm: "r", total: 3, reward: "R", title: "T", removed: 2, name: "N", written: 1, imported: 1, location: "L", at: 1, until: 1, open: 2, minutes: 30, max: 999, every: 2, attribute: "A" }), key).not.toThrow();
      }
    }
  });
});

describe("English texts", () => {
  it("have exactly the keys of the German texts", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort());
  });

  it("are all valid and can be formatted", () => {
    const t = createTranslator("en", en, "w");
    for (const key of Object.keys(en) as MessageKey[]) {
      expect(() => new IntlMessageFormat(en[key], "en"), key).not.toThrow();
      expect(() => t(key, { xp: 1, level: 1, dan: 1, count: 1, message: "x", time: new Date(), min: 12, url: "u", user: "u", code: "C", next: 1, gap: 5, attributes: "A", times: 2, frequency: "yearly", streak: 1, done: 1, date: "1.1.", field: "F", when: "heute", n: 2, rhythm: "r", total: 3, reward: "R", title: "T", removed: 2, name: "N", written: 1, imported: 1, location: "L", at: 1, until: 1, open: 2, minutes: 30, max: 999, every: 2, attribute: "A" }), key).not.toThrow();
    }
  });

  it("use ordinals for the Dan titles", () => {
    const t = createTranslator("en", en, null);
    expect([1, 2, 3, 4, 11].map((dan) => t("title.dan", { dan }))).toEqual(["1st Dan", "2nd Dan", "3rd Dan", "4th Dan", "11th Dan"]);
  });
});

describe("system language", () => {
  it("is German for German, English otherwise", () => {
    expect(systemLocale(["de-AT", "en"])).toBe("de");
    expect(systemLocale(["fr-FR", "de"])).toBe("de");
    expect(systemLocale(["fr-FR"])).toBe("en");
    expect(systemLocale([])).toBe("en");
  });
});

describe("composed keys", () => {
  it("exist for every status of a campaign and its quests", () => {
    for (const status of ["planned", "completed", "locked", "unlocked", "questDone"]) {
      expect(de, status).toHaveProperty(`campaign.${status}`);
    }
  });

  it("return the key instead of failing when a text is missing", () => {
    const t = createTranslator("de", de, null);
    expect(t("campaign.nothing" as MessageKey)).toBe("campaign.nothing");
  });
});

describe("gendering of titles", () => {
  const title = (s: "m" | "w" | "d" | "x" | null, key: MessageKey) =>
    createTranslator("de", de, s)(key);

  it("uses the masculine and feminine form", () => {
    expect(title("m", "title.5")).toBe("Kämpfer");
    expect(title("w", "title.5")).toBe("Kämpferin");
    expect(title("w", "title.3")).toBe("Adeptin");
  });

  it("uses the colon for diverse and no answer", () => {
    expect(title("d", "title.8")).toBe("Meister:in");
    expect(title("x", "title.7")).toBe("Expert:in");
    expect(title("d", "title.4")).toBe("Gefährt:in");
  });

  it("uses the form for no answer without a chosen salutation", () => {
    expect(title(null, "title.6")).toBe("Veteran:in");
  });

  it("leaves neutral titles unchanged", () => {
    expect(title("w", "title.1")).toBe("Trainee");
    expect(createTranslator("de", de, "m")("title.dan", { dan: 2 })).toBe("2. Dan");
  });
});
