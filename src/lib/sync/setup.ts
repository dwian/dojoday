/**
 * Sync setup via the Rust commands, used by the settings page. Passwords are passed through
 * and never stored in the UI.
 */

import { invoke } from "@tauri-apps/api/core";

export interface ServerAccess {
  url: string;
  user: string;
  webdavPassword: string;
}

/** Minimum length of the sync password. */
export const MIN_SYNC_PASSWORD = 12;

/** First device. Returns the recovery key, to be shown once. */
export function setupNew(access: ServerAccess, syncPassword: string): Promise<string> {
  return invoke<string>("sync_setup_new", { ...access, syncPassword });
}

/** Additional device, with password or recovery key. */
export function join(access: ServerAccess, secret: string, useRecoveryKey: boolean): Promise<void> {
  return invoke<void>("sync_join", { ...access, secret, useRecoveryKey });
}

export function disconnect(): Promise<void> {
  return invoke<void>("sync_disconnect");
}

/** Deletes all sync data on the server and disconnects this device. */
export function deleteRemote(): Promise<void> {
  return invoke<void>("sync_delete_remote");
}

/** Recovery key not yet confirmed (survives a reload of the UI). */
export function pendingRecoveryKey(): Promise<string | null> {
  return invoke<string | null>("sync_pending_recovery_key");
}

/** The key has been noted; Rust forgets it. */
export function confirmRecoveryKey(): Promise<void> {
  return invoke<void>("sync_confirm_recovery_key");
}

/**
 * Local network permission (Android 17+), requested if needed. True if access is allowed;
 * always true on desktop.
 */
export async function requestLocalNetwork(): Promise<boolean> {
  try {
    const r = await invoke<{ localNetwork: string }>("plugin:localnet|request");
    return r.localNetwork === "granted";
  } catch (e) {
    console.warn(`[localnet] ${String(e)}`);
    return false;
  }
}

/** New sync password; `current` must open the key file on the server. */
export function changePassword(current: string, newPassword: string): Promise<void> {
  return invoke<void>("sync_change_password", { current, newPassword });
}
