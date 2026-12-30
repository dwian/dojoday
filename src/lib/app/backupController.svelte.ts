/**
 * Backup state and actions for the settings page, the start page prompt and the setup assistant
 * (docs/de/Funktionen/Datensicherung.md). Backs up on app start when due; if the target cannot be
 * reached, the start page asks whether to retry, change the target or postpone.
 */

import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import type { AppService, AppState } from "./appService";
import type { Journey } from "../domain/restore";
import type { EventStore } from "../storage/eventStore";
import { runBackup, sortedBackups } from "../backup/backupEngine";
import { backupFileName, parseBackup, serializeBackup, type Backup } from "../backup/format";
import { backupDue, type BackupCycle } from "../backup/rotation";
import { tauriBackupTarget } from "../backup/transport";
import { isSyncError, type SyncError } from "../sync/transport";

const META_LAST = "backup_last";
const META_CYCLE = "backup_cycle";
const META_AUTO = "backup_auto";

/** Errors that mean "target not reachable right now" rather than "something is wrong". */
const UNREACHABLE = new Set(["WEBDAV_NETWORK", "BACKUP_FOLDER_NOT_FOUND"]);

interface BackupStatus {
  kind: "webdav" | "folder" | null;
  location: string | null;
  has_password: boolean;
}

/** Current time, or a stored timestamp as Date. */
const dateOf = (value?: string) => (value === undefined ? new Date() : new Date(value));

export function toBackupError(e: unknown): SyncError {
  const err = isSyncError(e) ? e : { code: "unknown", detail: String(e) };
  console.warn(`[backup] ${err.code}: ${err.detail}`);
  return err;
}

export class BackupController {
  kind = $state<"webdav" | "folder" | null>(null);
  location = $state<string | null>(null);
  hasPassword = $state(false);
  cycle = $state<BackupCycle>("daily");
  auto = $state(true);
  last = $state<Date | null>(null);
  running = $state(false);
  error = $state<SyncError | null>(null);
  /** The automatic backup could not reach the target; the start page asks what to do. */
  unreachable = $state(false);

  constructor(
    private readonly app: AppService,
    private readonly store: EventStore,
    /** Called after a restore changed the data. */
    private readonly onChanged: () => void,
  ) {}

  get configured(): boolean {
    return this.kind !== null && this.hasPassword;
  }

  async refreshStatus(): Promise<void> {
    try {
      const s = await invoke<BackupStatus>("backup_status");
      this.kind = s.kind;
      this.location = s.location;
      this.hasPassword = s.has_password;
    } catch (e) {
      this.kind = null;
      this.error = toBackupError(e);
    }
    const [last, cycle, auto] = await Promise.all([
      this.store.metaGet(META_LAST),
      this.store.metaGet(META_CYCLE),
      this.store.metaGet(META_AUTO),
    ]);
    this.last = last ? dateOf(last) : null;
    this.cycle = cycle === "weekly" ? "weekly" : "daily";
    this.auto = auto !== "off";
  }

  /** Called on app start. */
  async runIfDue(now = dateOf()): Promise<void> {
    if (this.configured && this.auto && backupDue(this.last, this.cycle, now)) await this.backupNow(true);
  }

  /** Returns true on success. `automatic`: unreachable targets lead to the start page prompt. */
  async backupNow(automatic = false): Promise<boolean> {
    if (this.running) return false;
    this.running = true;
    this.error = null;
    try {
      const now = dateOf();
      const result = await runBackup(
        await this.app.backupEvents(),
        tauriBackupTarget,
        now,
        this.cycle,
        await getVersion(),
      );
      if (result.rotationError) toBackupError(result.rotationError);
      await this.store.metaSet(META_LAST, now.toISOString());
      this.last = now;
      this.unreachable = false;
      return true;
    } catch (e) {
      const err = toBackupError(e);
      if (automatic && UNREACHABLE.has(err.code)) this.unreachable = true;
      else this.error = err;
      return false;
    } finally {
      this.running = false;
    }
  }

  /** "Later": ask again on the next start. */
  postpone(): void {
    this.unreachable = false;
  }

  async setCycle(cycle: BackupCycle): Promise<void> {
    await this.store.metaSet(META_CYCLE, cycle);
    this.cycle = cycle;
  }

  async setAuto(auto: boolean): Promise<void> {
    await this.store.metaSet(META_AUTO, auto ? "on" : "off");
    this.auto = auto;
  }

  async setPassword(password: string): Promise<void> {
    await invoke("backup_set_password", { password });
    this.hasPassword = true;
  }

  async setWebdav(url: string, user: string, password: string): Promise<void> {
    await invoke("backup_set_webdav", { url, user, password });
    await this.refreshStatus();
  }

  /** Opens the folder dialog; false if cancelled. */
  async chooseFolder(): Promise<boolean> {
    const location = await invoke<string | null>("backup_choose_folder");
    await this.refreshStatus();
    return location !== null;
  }

  /** Removes target and password from this device; existing backups stay. */
  async disable(): Promise<void> {
    await invoke("backup_disable");
    await this.refreshStatus();
  }

  /** Saves a backup as a single file at a place the user chooses; false if cancelled. */
  async exportFile(label: string): Promise<boolean> {
    const now = dateOf();
    const content = serializeBackup(await this.app.backupEvents(), now, await getVersion());
    return invoke<boolean>("backup_export", {
      name: backupFileName(now),
      content,
      label,
    });
  }

  /** Backups in the target, newest first. */
  async list(): Promise<string[]> {
    return sortedBackups(await tauriBackupTarget.list());
  }

  /** Without `password` the stored backup password is used. */
  async read(name: string, password?: string): Promise<Backup> {
    return parseBackup(await invoke<string>("backup_read", { name, password: password ?? null }));
  }

  /** Lets the user choose a backup file; false if cancelled. Open it with `openImport`. */
  pickImport(label: string): Promise<boolean> {
    return invoke<boolean>("backup_import_pick", { label });
  }

  async openImport(password: string): Promise<Backup> {
    return parseBackup(await invoke<string>("backup_import_open", { password }));
  }

  /** After a data loss: takes over the events of the backup. Returns the number added. */
  async restore(backup: Backup): Promise<number> {
    const added = await this.app.importBackup(backup.events);
    this.onChanged();
    return added;
  }

  journeys(): Journey[] {
    return this.app.journeys();
  }

  previewTravel(until: string): AppState {
    return this.app.previewTravel(until);
  }

  /**
   * Time machine: only after a fresh backup, which keeps the hidden events safe from a later
   * cleanup of old data. Throws if the backup fails.
   */
  async timeTravel(until: string): Promise<void> {
    if (!this.configured) throw toBackupError({ code: "BACKUP_NOT_CONFIGURED", detail: "" });
    if (!(await this.backupNow())) throw this.error ?? toBackupError({ code: "BACKUP_IO", detail: "" });
    await this.app.travelTo(until);
    this.onChanged();
  }
}
