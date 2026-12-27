import { de, type MessageKey } from "../i18n/de";
import type { Translate } from "../i18n/translator";
import type { SyncError } from "./transport";

/** Translates an error code from Rust; unknown codes get a general text. */
export function syncErrorText(e: SyncError, t: Translate): string {
  const key = `syncError.${e.code}`;
  return key in de ? t(key as MessageKey) : t("syncError.unknown", { code: e.code });
}
