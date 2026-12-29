/** Opens the help pages in the browser; the address is fixed in Rust (lib.rs, HELP_URL). */

import { invoke } from "@tauri-apps/api/core";

export async function openHelp(): Promise<void> {
  try {
    await invoke("open_help");
  } catch (e) {
    console.error("Could not open the help", e);
  }
}
