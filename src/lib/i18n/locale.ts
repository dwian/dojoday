/**
 * UI language per device (docs/Entwicklung/Uebersetzungen.md). "system" follows the language of
 * the operating system: German for German, English for everything else.
 */

import { de, type Messages } from "./de";
import { en } from "./en";

export type Locale = "de" | "en";
export type LanguageChoice = "system" | Locale;

export const LOCALES: readonly Locale[] = ["de", "en"];
export const LANGUAGE_CHOICES: readonly LanguageChoice[] = ["system", ...LOCALES];

/** Name of each language in that language, shown in the selection */
export const LANGUAGE_NAMES: Readonly<Record<Locale, string>> = { de: "Deutsch", en: "English" };

const MESSAGES: Readonly<Record<Locale, Messages>> = { de, en };

export function messagesFor(locale: Locale): Messages {
  return MESSAGES[locale];
}

/** Language for "system", from the preferred languages of the WebView. */
export function systemLocale(languages: readonly string[]): Locale {
  for (const l of languages) {
    const base = l.toLowerCase().split("-")[0];
    if ((LOCALES as readonly string[]).includes(base)) return base as Locale;
  }
  return "en";
}

export function resolveLocale(choice: LanguageChoice, languages: readonly string[]): Locale {
  return choice === "system" ? systemLocale(languages) : choice;
}

const LANGUAGE_KEY = "dojoday.language";

export function loadLanguage(): LanguageChoice {
  try {
    const v = localStorage.getItem(LANGUAGE_KEY);
    return v === "de" || v === "en" ? v : "system";
  } catch {
    return "system";
  }
}

export function saveLanguage(choice: LanguageChoice): void {
  try {
    if (choice === "system") localStorage.removeItem(LANGUAGE_KEY);
    else localStorage.setItem(LANGUAGE_KEY, choice);
  } catch {
    // Without storage the choice lasts until the app restarts.
  }
}
