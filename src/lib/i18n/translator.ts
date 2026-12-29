/**
 * Translator based on intl-messageformat. Plain TypeScript without Svelte can be tested
 * without UI; Session creates the instance used by all components.
 */

import { IntlMessageFormat, type PrimitiveType } from "intl-messageformat";
import type { Salutation } from "../domain/events";
import type { MessageKey, Messages } from "./de";

type Values = Record<string, PrimitiveType>;
export type Translate = (key: MessageKey, values?: Values) => string;

/** Without a chosen salutation the unspecified form applies. */
export function createTranslator(
  locale: string,
  messages: Messages,
  salutation: Salutation | null,
): Translate {
  const cache = new Map<MessageKey, IntlMessageFormat>();
  const base = { salutation: salutation ?? "x" };

  return (key, values) => {
    let format = cache.get(key);
    if (!format) {
      const text = messages[key];
      // A missing text (dynamic key) must not break the page; the key shows what is missing.
      if (typeof text !== "string") {
        console.error(`Missing text: ${key}`);
        return key;
      }
      format = new IntlMessageFormat(text, locale);
      cache.set(key, format);
    }
    return String(format.format({ ...base, ...values }));
  };
}
