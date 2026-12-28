import { isActionable, type Campaign } from "./campaigns";
import type { Quest } from "./quests";
import { dueSortKey, isScheduledLater } from "./schedule";

/** Completed, non-deleted quests and JDIs, most recently completed first (by HLC). */
export function completedNewestFirst(quests: Iterable<Quest>): Quest[] {
  return [...quests]
    .filter((q) => q.completedAt !== null && !q.deleted)
    .sort((a, b) => (a.completedAt! < b.completedAt! ? 1 : a.completedAt! > b.completedAt! ? -1 : 0));
}

/** Number of completed entries shown on the start page. */
export const DONE_PREVIEW = 5;

/**
 * Open quests or JDIs that can be worked on (campaign quests only once unlocked), sorted by due
 * date (JDIs have none). Used by the JDI and quest sections of the start page. With `hideScheduled`, entries
 * scheduled for a later day are left out and counted in `hidden`.
 */
export function openEntries(
  quests: ReadonlyMap<string, Quest>,
  campaigns: ReadonlyMap<string, Campaign>,
  kind: Quest["kind"],
  today: string,
  hideScheduled: boolean,
): { visible: Quest[]; hidden: number } {
  const all = [...quests.values()]
    .filter((q) => q.kind === kind && isActionable(q, quests, campaigns))
    .sort((a, b) => {
      const ka = dueSortKey(a.due);
      const kb = dueSortKey(b.due);
      return ka < kb ? -1 : ka > kb ? 1 : a.id < b.id ? -1 : 1;
    });
  const visible = hideScheduled ? all.filter((q) => !(q.scheduled && isScheduledLater(q.scheduled, today))) : all;
  return { visible, hidden: all.length - visible.length };
}
