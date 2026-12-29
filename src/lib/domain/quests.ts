/**
 * Quest rules, applied per event by `projectGame` (game.ts).
 *
 * Conflict rules (docs/Technik/Ereignisse.md):
 * - different fields changed → both changes apply,
 * - same field changed → the later change (by HLC) wins,
 * - quest completed twice → XP only once,
 * - deleted and edited concurrently → delete wins; the quest can be restored from the trash.
 * Because events are sorted by HLC and each update only touches its own fields, "later wins"
 * follows automatically.
 *
 * JDIs are always trivial and earn only total XP, never attribute XP; they have no dates.
 * Changes to their difficulty, attribute or dates are ignored.
 *
 * Attribute balance: if a quest's attribute is locked when it is completed (see
 * `lockedAttributes`), the completion earns no XP. The state at completion time in HLC order
 * decides, so all devices reach the same result.
 */

import {
  DEFAULT_QUEST_ATTRIBUTE,
  isAttribute,
  type AnyEvent,
  type Attribute,
  type Difficulty,
  type QuestKind,
} from "./events";
import { QUEST_XP, lockedAttributes, type XpTotals } from "./xp";
import { isDateTimeValue } from "./schedule";

/** Valid date value or null; invalid values from events are dropped. */
function dateOrNull(v: unknown): string | null {
  return isDateTimeValue(v) ? v : null;
}

export interface Quest {
  readonly id: string;
  readonly kind: QuestKind;
  readonly title: string;
  readonly difficulty: Difficulty;
  readonly attribute: Attribute;
  /** Attribute credited with the XP at completion, otherwise null */
  readonly xpAttribute: Attribute | null;
  /** Due date (local date, optional time) */
  readonly due: string | null;
  /** Scheduled date, same format as `due` */
  readonly scheduled: string | null;
  /** Template ID for occurrences of a recurring quest */
  readonly template: string | null;
  readonly campaign: string | null;
  /** Predecessor (campaign quests only) */
  readonly after: string | null;
  /** HLC at which `after` was set; a predecessor completed before that does not count */
  readonly afterSetAt: string | null;
  /** HLC of the first completion */
  readonly completedAt: string | null;
  /** In the trash */
  readonly deleted: boolean;
  /** XP earned by this quest (0 while open) */
  readonly xp: number;
  /** The attribute was locked at completion, so it earned no XP. */
  readonly lockedAtCompletion: boolean;
}

export type MutableQuest = { -readonly [K in keyof Quest]: Quest[K] };

/**
 * Applies one quest event. `xp` holds the totals shared with rituals, needed to decide
 * whether an attribute is locked.
 */
export function applyQuestEvent(e: AnyEvent, quests: Map<string, MutableQuest>, xp: XpTotals): void {
  if (e.type === "quest.created") {
    // A second creation with the same ID is ignored.
    if (quests.has(e.entity)) return;
    const kind: QuestKind = e.data.kind === "jdi" ? "jdi" : "quest";
    quests.set(e.entity, {
      id: e.entity,
      kind,
      title: e.data.title,
      difficulty: kind === "jdi" ? "trivial" : e.data.difficulty,
      attribute: isAttribute(e.data.attribute) ? e.data.attribute : DEFAULT_QUEST_ATTRIBUTE,
      xpAttribute: null,
      // JDIs have no dates; dates from older app versions are ignored.
      due: kind === "jdi" ? null : dateOrNull(e.data.due),
      scheduled: kind === "jdi" ? null : dateOrNull(e.data.scheduled),
      template: e.data.template ?? null,
      campaign: typeof e.data.campaign === "string" && e.data.campaign ? e.data.campaign : null,
      after: e.data.campaign && typeof e.data.after === "string" && e.data.after ? e.data.after : null,
      afterSetAt: e.hlc,
      completedAt: null,
      deleted: false,
      xp: 0,
      lockedAtCompletion: false,
    });
    return;
  }

  const q = quests.get(e.entity);
  // Events for unknown quests are skipped; with HLC ordering the creation always comes first.
  if (!q) return;

  switch (e.type) {
    case "quest.updated":
      // Fields are updated in the trash too, so a restored quest shows its latest state.
      if (e.data.title !== undefined) q.title = e.data.title;
      if (q.kind === "jdi") break; // only the title of a JDI can change
      // null removes a date; a missing field leaves it unchanged.
      if (e.data.due !== undefined) q.due = dateOrNull(e.data.due);
      if (e.data.scheduled !== undefined) q.scheduled = dateOrNull(e.data.scheduled);
      if (e.data.after !== undefined && q.campaign) {
        q.after = typeof e.data.after === "string" && e.data.after ? e.data.after : null;
        q.afterSetAt = e.hlc;
      }
      // Changing difficulty or attribute later does not move XP already granted.
      if (e.data.difficulty !== undefined) q.difficulty = e.data.difficulty;
      if (isAttribute(e.data.attribute)) q.attribute = e.data.attribute;
      break;
    case "quest.completed":
      if (q.completedAt !== null) break;
      q.completedAt = e.hlc;
      if (q.kind === "jdi") {
        q.xp = QUEST_XP.trivial;
        xp.total += q.xp;
      } else if (lockedAttributes(xp.byAttribute).includes(q.attribute)) {
        q.lockedAtCompletion = true;
      } else {
        q.xp = QUEST_XP[q.difficulty];
        q.xpAttribute = q.attribute;
        xp.total += q.xp;
        xp.byAttribute[q.attribute] += q.xp;
      }
      break;
    case "quest.deleted":
      q.deleted = true;
      break;
    case "quest.restored":
      q.deleted = false;
      break;
  }
}
