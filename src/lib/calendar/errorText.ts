import { de, type MessageKey } from "../i18n/de";
import type { Translate } from "../i18n/translator";
import { syncErrorText } from "../sync/errorText";
import type { SyncError } from "../sync/transport";

/** Error text for calendar errors; falls back to the general sync texts. */
export function calendarErrorText(e: SyncError, t: Translate): string {
  const key = `calendarError.${e.code}`;
  return key in de ? t(key as MessageKey) : syncErrorText(e, t);
}
