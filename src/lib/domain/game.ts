/**
 * Derives the complete game state from all events (called by AppService after every change).
 * Quests and rituals are processed in a single pass in HLC order because they share the XP
 * totals: whether an attribute is locked depends on the combined totals at each completion.
 */

import { orderEvents, type AnyEvent, type Attribute } from "./events";
import { applyQuestEvent, type MutableQuest, type Quest } from "./quests";
import { applyRitualEvent, type MutableRitual, type Ritual } from "./rituals";
import { applyRecurringEvent, type MutableTemplate, type RecurringTemplate } from "./recurring";
import { applyCampaignEvent, type Campaign, type MutableCampaign } from "./campaigns";
import { applyRewardEvent, resetRewards, type MutableReward, type Reward } from "./rewards";
import { emptyXpTotals } from "./xp";
import { applyReset } from "./reset";

export interface GameState {
  readonly quests: ReadonlyMap<string, Quest>;
  readonly rituals: ReadonlyMap<string, Ritual>;
  /** Recurring quest templates */
  readonly templates: ReadonlyMap<string, RecurringTemplate>;
  readonly campaigns: ReadonlyMap<string, Campaign>;
  readonly rewards: ReadonlyMap<string, Reward>;
  readonly totalXp: number;
  /** Earned XP per attribute */
  readonly attributeXp: Readonly<Record<Attribute, number>>;
}

export function projectGame(events: Iterable<AnyEvent>): GameState {
  const quests = new Map<string, MutableQuest>();
  const rituals = new Map<string, MutableRitual>();
  const templates = new Map<string, MutableTemplate>();
  const campaigns = new Map<string, MutableCampaign>();
  const rewards = new Map<string, MutableReward>();
  // Running totals. XP is never subtracted (not even on delete), so at any point they equal
  // the totals at the time of each completion.
  const xp = emptyXpTotals();
  // Templates and campaigns removed by a reset (see reset.ts)
  const removed = { templates: new Set<string>(), campaigns: new Set<string>() };

  for (const e of orderEvents(events)) {
    if (e.type === "quest.created" && isOrphan(e.data, removed)) continue;
    if (e.type.startsWith("quest.")) applyQuestEvent(e, quests, xp);
    else if (e.type.startsWith("ritual.")) applyRitualEvent(e, rituals, xp);
    else if (e.type.startsWith("recurring.")) {
      applyRecurringEvent(e, templates);
      // Link an existing quest that became the first occurrence (otherwise set at creation)
      if (e.type === "recurring.created" && e.data.first) {
        const q = quests.get(e.data.first);
        if (q && q.kind === "quest" && !q.template && !q.campaign && templates.get(e.entity)?.first === q.id) {
          q.template = e.entity;
        }
      }
    }
    else if (e.type.startsWith("campaign.")) applyCampaignEvent(e, campaigns);
    else if (e.type.startsWith("reward.")) applyRewardEvent(e, rewards);
    else if (e.type === "game.reset") {
      applyReset(e.data, { quests, rituals, templates, campaigns, xp, removed });
      resetRewards(rewards);
    }
  }

  return { quests, rituals, templates, campaigns, rewards, totalXp: xp.total, attributeXp: xp.byAttribute };
}

/** Quest of a series or campaign removed by a reset, but synced later from another device */
function isOrphan(
  data: { template?: string; campaign?: string },
  removed: { templates: Set<string>; campaigns: Set<string> },
): boolean {
  return (!!data.template && removed.templates.has(data.template)) || (!!data.campaign && removed.campaigns.has(data.campaign));
}
