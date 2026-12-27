import { de, type MessageKey } from "../i18n/de";
import type { Translate } from "../i18n/translator";
import type { SyncError } from "../sync/transport";

/**
 * Translates a backup error. WebDAV and keystore errors share the texts of the sync, because the
 * backup uses the same Rust code for them.
 */
export function backupErrorText(e: SyncError, t: Translate): string {
  for (const key of [`backupError.${e.code}`, `syncError.${e.code}`]) {
    if (key in de) return t(key as MessageKey);
  }
  return t("syncError.unknown", { code: e.code });
}
