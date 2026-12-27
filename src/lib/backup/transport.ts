/**
 * Backup target as seen by the backup flow. Content is plain JSON; compression, encryption and
 * the target itself (WebDAV or folder) are handled in Rust (src-tauri/src/backup.rs).
 */

import { invoke } from "@tauri-apps/api/core";

export interface BackupTarget {
  list(): Promise<string[]>;
  write(name: string, content: string): Promise<void>;
  remove(name: string): Promise<void>;
}

export const tauriBackupTarget: BackupTarget = {
  list: () => invoke<string[]>("backup_list"),
  write: (name, content) => invoke("backup_write", { name, content }),
  remove: (name) => invoke("backup_delete", { name }),
};

/** In-memory target for tests. */
export class InMemoryBackupTarget implements BackupTarget {
  readonly files = new Map<string, string>();

  async list(): Promise<string[]> {
    return [...this.files.keys()];
  }

  async write(name: string, content: string): Promise<void> {
    if (this.files.has(name)) throw new Error(`exists: ${name}`);
    this.files.set(name, content);
  }

  async remove(name: string): Promise<void> {
    this.files.delete(name);
  }
}
