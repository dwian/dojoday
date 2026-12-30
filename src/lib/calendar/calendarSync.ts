/**
 * Calendar sync (docs/de/Funktionen/Kalender.md), run by CalendarController on app start
 * and on demand:
 * 1. Read back: own entries that changed in the calendar (different ETag) or were deleted are
 *    applied to their quests, open quests only.
 * 2. Write: for every quest with a date the wanted entry is built and written if it differs
 *    from the last written one. Entries whose quest no longer has a date are deleted.
 *
 * Because changes from the calendar are read first, a concurrent change in app and calendar
 * resolves in favor of the calendar. Conditional requests (If-Match) prevent overwriting changes
 * made elsewhere; a conflict is resolved on the next run.
 *
 * The sync state (ETag and last written entry per quest) stays on the device.
 */

import { isActionable } from "../domain/campaigns";
import type { GameState } from "../domain/game";
import type { Quest } from "../domain/quests";
import {
  buildIcs,
  buildSeriesIcs,
  changesFromCalendar,
  entryFor,
  excludedIndices,
  fingerprint,
  itemName,
  parseIcs,
  seriesDays,
  seriesLastDay,
  seriesEntryFor,
  seriesFingerprint,
  seriesName,
  type CalendarEntry,
  type QuestChanges,
  type SeriesEntry,
} from "./ical";

export interface CalendarTransport {
  /** Own entries (`dojoday-….ics`) with their ETag */
  list(): Promise<{ name: string; etag: string }[]>;
  get(name: string): Promise<{ content: string; etag: string | null } | null>;
  /** With `etag` only if unchanged, without only if new; otherwise throws `CalendarConflict` */
  put(name: string, content: string, etag: string | null): Promise<{ etag: string | null }>;
  delete(name: string, etag: string | null): Promise<void>;
}

/** The entry was changed in the meantime (HTTP 412). */
export class CalendarConflict extends Error {
  constructor(name: string) {
    super(name);
    this.name = "CalendarConflict";
  }
}

interface Item {
  name: string;
  /** ETag after the last write/read; null if the server sent none */
  etag: string | null;
  /** Last written or applied entry */
  entry: CalendarEntry;
  /** Completed quest whose entry was deleted in the calendar: do not recreate it */
  gone?: boolean;
}

interface SeriesItem {
  name: string;
  etag: string | null;
  entry: SeriesEntry;
}

export interface CalendarState {
  /** Calendar this state belongs to; a different calendar starts over */
  calendar: string;
  items: Record<string, Item>;
  /** Series entries of recurring quests, per template */
  series?: Record<string, SeriesItem>;
}

/** The part of AppService the calendar sync needs */
export interface CalendarApp {
  state(): GameState;
  update(id: string, changes: QuestChanges): Promise<void>;
  /** For occurrences this means "skip" (the next one is created) */
  delete(id: string): Promise<void>;
  skipRecurring(id: string, index: number): Promise<void>;
  endRecurring(id: string): Promise<void>;
}

export interface CalendarResult {
  imported: number;
  written: number;
  deleted: number;
  conflicts: number;
}

/** A quest appears in the calendar if it is not deleted, completed or unlocked, and has a date */
function wanted(q: Quest, s: GameState): CalendarEntry | null {
  if (q.deleted) return null;
  if (!q.completedAt && !isActionable(q, s.quests, s.campaigns)) return null;
  return entryFor(q);
}

const isOpen = (q: Quest | undefined): boolean => !!q && !q.deleted && !q.completedAt;

export async function syncCalendar(
  app: CalendarApp,
  transport: CalendarTransport,
  state: CalendarState,
  now: Date,
): Promise<CalendarResult> {
  const result: CalendarResult = { imported: 0, written: 0, deleted: 0, conflicts: 0 };
  const remote = new Map((await transport.list()).map((r) => [r.name, r.etag]));

  // 1. Read back from the calendar
  for (const [questId, item] of Object.entries(state.items)) {
    if (item.gone) continue;
    const remoteEtag = remote.get(item.name);
    const q = app.state().quests.get(questId);
    if (remoteEtag === undefined) {
      // Deleted in the calendar
      if (q && isOpen(q) && q.template) {
        // Occurrence: skip it this time, the next one is created
        await app.delete(questId);
        result.imported++;
        delete state.items[questId];
      } else if (q && isOpen(q)) {
        if (q.due !== null || q.scheduled !== null) {
          await app.update(questId, { due: null, scheduled: null });
          result.imported++;
        }
        delete state.items[questId];
      } else if (q?.completedAt) {
        item.gone = true; // do not recreate completed ones
      } else {
        delete state.items[questId];
      }
      continue;
    }
    if (item.etag === null) {
      // The server sent no ETag when writing: take the current one, read nothing
      item.etag = remoteEtag;
      continue;
    }
    if (remoteEtag === item.etag) continue;
    const got = await transport.get(item.name);
    if (!got) continue;
    item.etag = got.etag ?? remoteEtag;
    const parsed = parseIcs(got.content);
    if (!parsed || !q || !isOpen(q)) continue;
    if (parsed.cancelled && q.template) {
      await app.delete(questId);
      result.imported++;
      continue;
    }
    const changes = changesFromCalendar(parsed, item.entry);
    if (Object.keys(changes).length > 0) {
      await app.update(questId, changes);
      result.imported++;
    }
  }

  // 1b. Read back series: skip deleted single dates, end deleted series
  const series = (state.series ??= {});
  for (const [templateId, item] of Object.entries(series)) {
    const t = app.state().templates.get(templateId);
    const remoteEtag = remote.get(item.name);
    if (remoteEtag === undefined) {
      if (t && !t.ended) {
        await app.endRecurring(templateId);
        result.imported++;
      }
      delete series[templateId];
      continue;
    }
    if (item.etag === null) {
      item.etag = remoteEtag;
      continue;
    }
    if (remoteEtag === item.etag) continue;
    const got = await transport.get(item.name);
    if (!got) continue;
    item.etag = got.etag ?? remoteEtag;
    if (!t) continue;
    const present = seriesDays(got.content, seriesLastDay(item.entry, t));
    if (!present) continue;
    for (const k of excludedIndices(item.entry, t, present)) {
      if (t.skipped.includes(k)) continue;
      await app.skipRecurring(templateId, k);
      result.imported++;
    }
  }

  // 2. Write the wanted state
  const s = app.state();
  const desired = new Map<string, CalendarEntry>();
  for (const q of s.quests.values()) {
    const e = wanted(q, s);
    if (e) desired.set(q.id, e);
  }

  for (const [questId, entry] of desired) {
    const item: Item | undefined = state.items[questId];
    if (item?.gone) continue;
    const name = itemName(questId);
    if (item && fingerprint(item.entry) === fingerprint(entry)) continue;
    // The entry already exists (e.g. written by another device): replace it conditionally
    const etag = item?.etag ?? remote.get(name) ?? null;
    try {
      const res = await transport.put(name, buildIcs(entry, now), etag);
      state.items[questId] = { name, etag: res.etag, entry };
      result.written++;
    } catch (e) {
      if (!(e instanceof CalendarConflict)) throw e;
      // The entry was changed in the calendar meanwhile; the next run applies that change
      // first and writes afterwards.
      result.conflicts++;
    }
  }

  // 3. Entries that should no longer be in the calendar
  for (const [questId, item] of Object.entries(state.items)) {
    if (desired.has(questId)) continue;
    const q = s.quests.get(questId);
    if (item.gone && q?.completedAt) continue;
    // Quests removed by a reset: completed ones stay in the calendar as history
    if (!q && item.entry.done) {
      delete state.items[questId];
      continue;
    }
    try {
      if (remote.has(item.name) || item.etag !== null) await transport.delete(item.name, item.etag);
      delete state.items[questId];
      result.deleted++;
    } catch (e) {
      if (!(e instanceof CalendarConflict)) throw e;
      result.conflicts++;
    }
  }

  // 4. Write or remove series
  const wantedSeries = new Map<string, SeriesEntry>();
  for (const t of s.templates.values()) {
    const e = seriesEntryFor(t, s.quests);
    if (e) wantedSeries.set(t.id, e);
  }
  for (const [templateId, entry] of wantedSeries) {
    const item = series[templateId];
    if (item && seriesFingerprint(item.entry) === seriesFingerprint(entry)) continue;
    const name = seriesName(templateId);
    try {
      const res = await transport.put(name, buildSeriesIcs(entry, now), item?.etag ?? remote.get(name) ?? null);
      series[templateId] = { name, etag: res.etag, entry };
      result.written++;
    } catch (e) {
      if (!(e instanceof CalendarConflict)) throw e;
      result.conflicts++;
    }
  }
  for (const [templateId, item] of Object.entries(series)) {
    if (wantedSeries.has(templateId)) continue;
    try {
      await transport.delete(item.name, item.etag);
      delete series[templateId];
      result.deleted++;
    } catch (e) {
      if (!(e instanceof CalendarConflict)) throw e;
      result.conflicts++;
    }
  }

  return result;
}
