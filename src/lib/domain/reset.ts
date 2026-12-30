/**
 * Reset (docs/de/Funktionen/Zuruecksetzen.md). Effect of a `game.reset` event at its position in
 * HLC order:
 * - XP (total and per attribute) and all streaks become zero,
 * - completed quests and JDIs, the trash, ended series and completed campaigns (with their
 *   quests) are dropped,
 * - the open entries named in the event are dropped too: campaigns with all their quests,
 *   series with their open occurrence,
 * - kept entries keep their dates.
 *
 * Later events for removed entries have no effect because the entries are no longer known.
 * Occurrences of removed series and quests of removed campaigns that another device creates
 * after the reset are ignored via `removed`.
 */

import type { EventPayloads } from "./events";
import { campaignStatus, type Campaign, type MutableCampaign } from "./campaigns";
import type { MutableQuest, Quest } from "./quests";
import { occurrenceNumber, type MutableTemplate, type RecurringTemplate } from "./recurring";
import type { MutableRitual, Ritual } from "./rituals";
import { emptyXpTotals, type XpTotals } from "./xp";

export interface ResetTarget {
  quests: Map<string, MutableQuest>;
  rituals: Map<string, MutableRitual>;
  templates: Map<string, MutableTemplate>;
  campaigns: Map<string, MutableCampaign>;
  xp: XpTotals;
  /** Removed templates and campaigns, accumulated over all resets */
  removed: { templates: Set<string>; campaigns: Set<string> };
}

export function applyReset(data: EventPayloads["game.reset"], g: ResetTarget): void {
  const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  const removedQuests = new Set(list(data.quests));
  const removedRituals = new Set(list(data.rituals));
  const removedTemplates = new Set(list(data.templates));
  const removedCampaigns = new Set(list(data.campaigns));

  // Campaigns: deleted, completed and deselected ones are dropped (state before removing quests)
  for (const c of g.campaigns.values()) {
    if (c.deleted || campaignStatus(c, g.quests) === "completed") removedCampaigns.add(c.id);
  }
  // Series: ended and deselected ones are dropped
  for (const t of g.templates.values()) if (t.ended) removedTemplates.add(t.id);

  // Remember the highest removed occurrence number per kept series
  const floors = new Map<string, number>();

  for (const q of [...g.quests.values()]) {
    const remove =
      q.completedAt !== null ||
      q.deleted ||
      removedQuests.has(q.id) ||
      (q.campaign !== null && removedCampaigns.has(q.campaign)) ||
      (q.template !== null && removedTemplates.has(q.template));
    if (!remove) continue;
    if (q.template) {
      const t = g.templates.get(q.template);
      const k = t ? occurrenceNumber(q.id, t) : null;
      if (k !== null) floors.set(q.template, Math.max(floors.get(q.template) ?? 0, k));
    }
    g.quests.delete(q.id);
  }

  for (const id of removedCampaigns) {
    g.campaigns.delete(id);
    g.removed.campaigns.add(id);
  }
  for (const id of removedTemplates) {
    g.templates.delete(id);
    g.removed.templates.add(id);
  }
  for (const [id, k] of floors) {
    const t = g.templates.get(id);
    if (t) t.floor = Math.max(t.floor, k);
  }

  for (const r of [...g.rituals.values()]) {
    if (r.deleted || removedRituals.has(r.id)) {
      g.rituals.delete(r.id);
      continue;
    }
    r.streak = 0;
    r.bestStreak = 0;
    r.lastCountedDay = null;
    r.lastAnyDay = null;
    r.countDay = null;
    r.countOnDay = 0;
    r.lastAcceptedAt = null;
    r.xp = 0;
    r.checked = new Set();
    r.checkedDay = null;
  }

  const zero = emptyXpTotals();
  g.xp.total = zero.total;
  Object.assign(g.xp.byAttribute, zero.byAttribute);
}

/** Entries offered on the reset page (checked = keep). */
export interface ResetCandidates {
  jdis: { id: string; title: string }[];
  rituals: { id: string; title: string }[];
  /** Open quests without campaign and series */
  quests: { id: string; title: string }[];
  /** Running recurring series */
  templates: { id: string; title: string }[];
  /** Running campaigns with the number of their open quests */
  campaigns: { id: string; title: string; openQuests: number }[];
}

interface CandidateSource {
  quests: ReadonlyMap<string, Quest>;
  rituals: ReadonlyMap<string, Ritual>;
  templates: ReadonlyMap<string, RecurringTemplate>;
  campaigns: ReadonlyMap<string, Campaign>;
}

export function resetCandidates(s: CandidateSource): ResetCandidates {
  const byTitle = <T extends { title: string }>(a: T, b: T) => a.title.localeCompare(b.title);
  const open = [...s.quests.values()].filter((q) => !q.deleted && !q.completedAt);
  return {
    jdis: open.filter((q) => q.kind === "jdi").map(({ id, title }) => ({ id, title })).sort(byTitle),
    rituals: [...s.rituals.values()].filter((r) => !r.deleted).map(({ id, title }) => ({ id, title })).sort(byTitle),
    quests: open
      .filter((q) => q.kind === "quest" && !q.campaign && !q.template)
      .map(({ id, title }) => ({ id, title }))
      .sort(byTitle),
    templates: [...s.templates.values()].filter((t) => !t.ended).map(({ id, title }) => ({ id, title })).sort(byTitle),
    campaigns: [...s.campaigns.values()]
      .filter((c) => !c.deleted && campaignStatus(c, s.quests) !== "completed")
      .map((c) => ({ id: c.id, title: c.title, openQuests: open.filter((q) => q.campaign === c.id).length }))
      .sort(byTitle),
  };
}
