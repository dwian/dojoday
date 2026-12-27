/**
 * Sync via the cloud storage (docs/Technik/Synchronisation.md, "Ablage im Cloudspeicher"), run by SyncController:
 * 1. Download: fetch unknown log files, validate them, take over their events, remember the
 *    file as processed.
 * 2. Upload: write own events after the last uploaded HLC into a new file with a unique name,
 *    then remember the HLC.
 * Every step can be repeated. An interrupted sync at most transfers events twice, and duplicates
 * are ignored by ID.
 */

import { v7 as uuidv7 } from "uuid";
import type { AppService } from "../app/appService";
import { isEventShape, type AnyEvent } from "../domain/events";
import type { EventStore } from "../storage/eventStore";
import type { SyncTransport } from "./transport";

/** Format version of the decrypted log file content. */
export const LOG_FILE_FORMAT = 1;

/** Sync meta keys start with `sync_`, see `EventStore.clearSyncState`. */
export const META_UPLOADED_HLC = "sync_uploaded_hlc";
const NAME_SEPARATOR = "__";

interface LogFile {
  format: number;
  device: string;
  events: unknown[];
}

export interface SyncResult {
  /** Newly processed files of other devices */
  filesDownloaded: number;
  /** New events taken over from them */
  eventsReceived: number;
  /** Own events uploaded */
  eventsSent: number;
  /** Files that need a newer app version (retried later) */
  filesNewer: number;
  /** Files with invalid content (skipped) */
  filesInvalid: number;
}

export function logFileName(deviceId: string): string {
  return `${deviceId}${NAME_SEPARATOR}${uuidv7()}.log`;
}

function deviceOf(name: string): string | null {
  const i = name.indexOf(NAME_SEPARATOR);
  return i > 0 ? name.slice(0, i) : null;
}

/** A file only contains events of the device it belongs to. */
function isEvent(e: unknown, device: string): e is AnyEvent {
  return isEventShape(e) && e.device === device;
}

export async function syncOnce(
  app: AppService,
  store: EventStore,
  transport: SyncTransport,
): Promise<SyncResult> {
  const result: SyncResult = {
    filesDownloaded: 0,
    eventsReceived: 0,
    eventsSent: 0,
    filesNewer: 0,
    filesInvalid: 0,
  };

  // 1. Download
  const known = await store.syncedFiles();
  const names = (await transport.list()).filter((n) => !known.has(n)).sort();
  for (const name of names) {
    const device = deviceOf(name);
    if (device === null) {
      result.filesInvalid++;
      continue;
    }
    let file: LogFile;
    try {
      file = JSON.parse(await transport.download(name)) as LogFile;
    } catch {
      // Not decryptable or not JSON: do not mark as processed, so a temporary error is retried
      // on the next sync.
      result.filesInvalid++;
      continue;
    }
    if (typeof file.format !== "number" || !Array.isArray(file.events)) {
      result.filesInvalid++;
      continue;
    }
    if (file.format > LOG_FILE_FORMAT) {
      app.markUpdateRequired();
      result.filesNewer++;
      continue;
    }
    const events = file.events.filter((e): e is AnyEvent => isEvent(e, device));
    if (events.length !== file.events.length) result.filesInvalid++;
    result.eventsReceived += await app.ingest(events);
    await store.markFileSynced(name);
    if (device !== app.deviceId) result.filesDownloaded++;
  }

  // New events can make occurrences due (previous one completed on another device). Create them
  // before uploading so they are transferred in the same run.
  if (result.eventsReceived > 0) await app.ensureRecurring();

  // 2. Upload
  const uploadedUpTo = await store.metaGet(META_UPLOADED_HLC);
  const own = app.ownEventsAfter(uploadedUpTo);
  if (own.length > 0) {
    const name = logFileName(app.deviceId);
    const content: LogFile = { format: LOG_FILE_FORMAT, device: app.deviceId, events: own };
    await transport.upload(name, JSON.stringify(content));
    await store.markFileSynced(name);
    await store.metaSet(META_UPLOADED_HLC, own[own.length - 1].hlc);
    result.eventsSent = own.length;
  }

  return result;
}
