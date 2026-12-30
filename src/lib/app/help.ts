/** Opens the help pages in the browser; the addresses are fixed in Rust (lib.rs, help_url). */

import { invoke } from "@tauri-apps/api/core";
import type { Locale } from "../i18n/locale";

export async function openHelp(language: Locale): Promise<void> {
  try {
    await invoke("open_help", { language });
  } catch (e) {
    console.error("Could not open the help", e);
  }
}
