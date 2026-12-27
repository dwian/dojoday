/**
 * Cloud storage as seen by the sync engine: list, upload and download log files. Content is
 * plain JSON; encryption happens in Rust.
 */

import { invoke } from "@tauri-apps/api/core";

export interface SyncTransport {
  list(): Promise<string[]>;
  /** Uploads a new file. False if it already existed (it stays unchanged). */
  upload(name: string, content: string): Promise<boolean>;
  download(name: string): Promise<string>;
}

/** Error from Rust: fixed code for translation plus technical detail. */
export interface SyncError {
  code: string;
  detail: string;
}

export function isSyncError(e: unknown): e is SyncError {
  return typeof e === "object" && e !== null && "code" in e && typeof e.code === "string";
}

/** Implementation via the Rust commands (WebDAV and encryption). */
export const tauriTransport: SyncTransport = {
  list: () => invoke<string[]>("sync_list"),
  upload: (name, content) => invoke<boolean>("sync_upload", { name, content }),
  download: (name) => invoke<string>("sync_download", { name }),
};

/** In-memory cloud storage for tests; several devices share one instance. */
export class InMemoryTransport implements SyncTransport {
  readonly files = new Map<string, string>();

  async list(): Promise<string[]> {
    return [...this.files.keys()];
  }

  async upload(name: string, content: string): Promise<boolean> {
    if (this.files.has(name)) return false;
    this.files.set(name, content);
    return true;
  }

  async download(name: string): Promise<string> {
    const content = this.files.get(name);
    if (content === undefined) throw new Error(`File missing: ${name}`);
    return content;
  }
}
