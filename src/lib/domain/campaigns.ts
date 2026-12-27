/**
 * Campaigns (docs/Funktionen/Kampagnen.md).
 *
 * Implements the logic of quests in campaigns as documented
 */

import { isCampaignColor, type AnyEvent, type CampaignColor } from "./events";
import type { Quest } from "./quests";

export interface Campaign {
  readonly id: string;
  readonly title: string;
  readonly color: CampaignColor;
  /** Special reward (free text), empty = none */
  readonly reward: string;
  /** In the trash (together with all its open quests) */
  readonly deleted: boolean;
  /** HLC of the "reward claimed" confirmation */
  readonly rewardClaimedAt: string | null;
}

export type MutableCampaign = { -readonly [K in keyof Campaign]: Campaign[K] };

export function applyCampaignEvent(e: AnyEvent, campaigns: Map<string, MutableCampaign>): void {
  if (e.type === "campaign.created") {
    if (campaigns.has(e.entity)) return;
    campaigns.set(e.entity, {
      id: e.entity,
      title: e.data.title,
      color: isCampaignColor(e.data.color) ? e.data.color : "blue",
      reward: typeof e.data.reward === "string" ? e.data.reward : "",
      deleted: false,
      rewardClaimedAt: null,
    });
    return;
  }
  const c = campaigns.get(e.entity);
  if (!c) return;
  switch (e.type) {
    case "campaign.updated":
      if (e.data.title !== undefined) c.title = e.data.title;
      if (isCampaignColor(e.data.color)) c.color = e.data.color;
      if (typeof e.data.reward === "string") c.reward = e.data.reward;
      break;
    case "campaign.deleted":
      c.deleted = true;
      break;
    case "campaign.restored":
      c.deleted = false;
      break;
    case "campaign.rewardClaimed":
      // A claimed reward stays claimed even if the campaign is reopened.
      if (c.rewardClaimedAt === null) c.rewardClaimedAt = e.hlc;
      break;
  }
}

/** The first non-deleted quest in the chain of predecessors, or null if there is none. */
function effectivePredecessor(q: Quest, quests: ReadonlyMap<string, Quest>): Quest | null {
  if (!q.campaign) return null;
  const seen = new Set<string>([q.id]);
  let id = q.after;
  while (id && !seen.has(id)) {
    seen.add(id);
    const p = quests.get(id);
    // Quests without campaign may lock, quests of other campaigns may not.
    if (!p || (p.campaign !== null && p.campaign !== q.campaign)) return null;
    if (!p.deleted) return p;
    id = p.after;
  }
  return null;
}

/** True if the quest can be worked on (see documentation). */
export function isUnlocked(q: Quest, quests: ReadonlyMap<string, Quest>): boolean {
  const p = effectivePredecessor(q, quests);
  if (!p || p.completedAt) return true;
  // Cycle: if the chain from the predecessor leads back to this quest, it counts as unlocked.
  return leadsTo(p, q.id, quests);
}

/** True if the chain of effective predecessors starting at `start` reaches `target`. */
function leadsTo(start: Quest, target: string, quests: ReadonlyMap<string, Quest>): boolean {
  const seen = new Set<string>();
  let cur: Quest | null = start;
  while (cur && !seen.has(cur.id)) {
    if (cur.id === target) return true;
    seen.add(cur.id);
    cur = effectivePredecessor(cur, quests);
  }
  return false;
}

/**
 * Creates the list of possible predecessors of `q` in QuestForm
 */
export function predecessorOptions(campaign: string, quests: ReadonlyMap<string, Quest>, q?: Quest): Quest[] {
  const own = campaignQuests(campaign, quests).filter((c) => !q || (c.id !== q.id && !leadsTo(c, q.id, quests)));
  const external = [...quests.values()]
    .filter((x) => x.kind === "quest" && x.campaign === null && x.due && !x.deleted && !x.completedAt)
    .sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : 0));
  return [...own, ...external];
}

/**
 * Predecessor for a new quest: the most recently created quest, but only if it belongs to the
 * chosen campaign (see documentation).
 */
export function defaultPredecessor(campaign: string | null, quests: ReadonlyMap<string, Quest>): string | null {
  if (!campaign) return null;
  let last: Quest | null = null;
  // IDs are UUIDv7 and sort by creation; occurrences (`<template>:<k>`) are not considered.
  for (const q of quests.values()) {
    if (q.kind !== "quest" || q.deleted || q.template) continue;
    if (!last || q.id > last.id) last = q;
  }
  return last && last.campaign === campaign ? last.id : null;
}

/**
 * Returns a list of quests of a campaign in sequence order (depth, then creation), for the campaign page.
 */
export function campaignQuests(campaign: string, quests: ReadonlyMap<string, Quest>): Quest[] {
  const list = [...quests.values()].filter((q) => q.campaign === campaign && !q.deleted);
  const depth = new Map<string, number>();
  const depthOf = (q: Quest): number => {
    const known = depth.get(q.id);
    if (known !== undefined) return known;
    // Count the chain up to the first quest without predecessor; a cycle stops counting.
    let d = 0;
    const seen = new Set<string>([q.id]);
    let p = effectivePredecessor(q, quests);
    while (p && !seen.has(p.id)) {
      seen.add(p.id);
      d++;
      p = effectivePredecessor(p, quests);
    }
    depth.set(q.id, d);
    return d;
  };
  // IDs are UUIDv7 and sort by creation.
  return list.sort((a, b) => depthOf(a) - depthOf(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export type CampaignStatus = "open" | "completed";

/** Completed if it has quests and all non-deleted ones are done. */
export function campaignStatus(campaign: string, quests: ReadonlyMap<string, Quest>): CampaignStatus {
  const list = campaignQuests(campaign, quests);
  return list.length > 0 && list.every((q) => q.completedAt) ? "completed" : "open";
}

/** The campaign is completed, has a reward, and the reward has not been claimed yet. */
export function rewardPending(c: Campaign, quests: ReadonlyMap<string, Quest>): boolean {
  return !c.deleted && !!c.reward.trim() && c.rewardClaimedAt === null && campaignStatus(c.id, quests) === "completed";
}

/**
 * Returns whether a quest is to be shown on the start page: an open, unlocked quest
 */
export function isActionable(
  q: Quest,
  quests: ReadonlyMap<string, Quest>,
  campaigns: ReadonlyMap<string, Campaign>,
): boolean {
  if (q.deleted || q.completedAt) return false;
  if (!q.campaign) return true;
  const c = campaigns.get(q.campaign);
  if (!c || c.deleted) return false;
  return isUnlocked(q, quests);
}

/** Maximum number of running campaigns besides the skygate campaign */
export const MAX_REGULAR_CAMPAIGNS = 4;

/** Running campaigns: not deleted and not completed (including those without quests). */
export function runningCampaigns(
  campaigns: ReadonlyMap<string, Campaign>,
  quests: ReadonlyMap<string, Quest>,
): Set<string> {
  return new Set(
    [...campaigns.values()]
      .filter((c) => !c.deleted && campaignStatus(c.id, quests) === "open")
      .map((c) => c.id),
  );
}

/**
 * Checks the campaign limit. `running` and `skygate` describe the state after the planned
 * change; AppService calls this before creating, restoring or reopening a campaign.
 */
export function withinCampaignLimit(running: ReadonlySet<string>, skygate: string | null): boolean {
  let regular = 0;
  for (const id of running) if (id !== skygate) regular++;
  return regular <= MAX_REGULAR_CAMPAIGNS;
}
