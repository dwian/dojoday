/**
 * Rewards (docs/de/Funktionen/Belohnungen.md): chosen by the player, earned by reaching a level of
 * the character or an attribute, or by completing a campaign. Claiming costs nothing; whether a
 * reward is ready is always derived from the current game state.
 */

import { campaignStatus, type Campaign } from "./campaigns";
import { isAttribute, type AnyEvent, type Attribute } from "./events";
import type { Quest } from "./quests";
import { attributeLevel, levelFromXp, lockedAttributes } from "./xp";

/** What a reward is bound to; fixed at creation. */
export type RewardTarget = "character" | "attribute" | "campaign";

export const MAX_REWARD_LEVEL = 999;

export interface Reward {
  readonly id: string;
  readonly title: string;
  readonly target: RewardTarget;
  /** Attribute for target "attribute" */
  readonly attribute: Attribute | null;
  /** Campaign for target "campaign" */
  readonly campaign: string | null;
  /** Level that makes the reward ready (character and attribute) */
  readonly level: number;
  /** Recurring every this many levels after `level`; null = once */
  readonly every: number | null;
  /** Number of claims since the last reset */
  readonly claims: number;
  readonly deleted: boolean;
}

export type MutableReward = { -readonly [K in keyof Reward]: Reward[K] };

/** Whole number in 1…MAX_REWARD_LEVEL, otherwise null. */
export function rewardLevel(v: unknown): number | null {
  const n = typeof v === "number" ? Math.trunc(v) : NaN;
  return n >= 1 && n <= MAX_REWARD_LEVEL ? n : null;
}

export function applyRewardEvent(e: AnyEvent, rewards: Map<string, MutableReward>): void {
  if (e.type === "reward.created") {
    if (rewards.has(e.entity)) return;
    const target: RewardTarget = e.data.target === "attribute" || e.data.target === "campaign" ? e.data.target : "character";
    rewards.set(e.entity, {
      id: e.entity,
      title: e.data.title,
      target,
      attribute: target === "attribute" && isAttribute(e.data.attribute) ? e.data.attribute : target === "attribute" ? "body" : null,
      campaign: target === "campaign" && typeof e.data.campaign === "string" ? e.data.campaign : null,
      level: rewardLevel(e.data.level) ?? 1,
      every: rewardLevel(e.data.every),
      claims: 0,
      deleted: false,
    });
    return;
  }
  const r = rewards.get(e.entity);
  if (!r) return;
  switch (e.type) {
    case "reward.updated":
      if (typeof e.data.title === "string") r.title = e.data.title;
      if (e.data.level !== undefined) r.level = rewardLevel(e.data.level) ?? r.level;
      if (e.data.every !== undefined) r.every = rewardLevel(e.data.every);
      break;
    case "reward.claimed":
      r.claims++;
      break;
    case "reward.deleted":
      r.deleted = true;
      break;
    case "reward.restored":
      r.deleted = false;
      break;
  }
}

/** A reset starts a new game: rewards stay, their claims start again; the trash is emptied. */
export function resetRewards(rewards: Map<string, MutableReward>): void {
  for (const r of [...rewards.values()]) {
    if (r.deleted) rewards.delete(r.id);
    else r.claims = 0;
  }
}

export type RewardStatus =
  | { state: "ready" }
  /** Ready, but the attribute is locked (five levels ahead of the lowest one) */
  | { state: "locked" }
  /** `levelsLeft`: levels still missing; null for a campaign that is not completed yet */
  | { state: "waiting"; levelsLeft: number | null }
  /** Claimed once and not recurring */
  | { state: "claimed" }
  /** The campaign no longer exists or is in the trash */
  | { state: "gone" };

export interface RewardContext {
  readonly totalXp: number;
  readonly attributeXp: Readonly<Record<Attribute, number>>;
  readonly campaigns: ReadonlyMap<string, Campaign>;
  readonly quests: ReadonlyMap<string, Quest>;
}

export function rewardStatus(r: Reward, g: RewardContext): RewardStatus {
  if (r.target === "campaign") {
    const c = r.campaign ? g.campaigns.get(r.campaign) : undefined;
    if (!c || c.deleted) return { state: "gone" };
    if (campaignStatus(c, g.quests) !== "completed") return { state: "waiting", levelsLeft: null };
    return r.claims > 0 ? { state: "claimed" } : { state: "ready" };
  }
  if (r.every === null && r.claims > 0) return { state: "claimed" };
  const current = r.target === "attribute" ? attributeLevel(g.attributeXp[r.attribute!]) : levelFromXp(g.totalXp);
  // Each claim moves a recurring reward on to its next threshold; missed thresholds stay owed.
  const threshold = r.level + r.claims * (r.every ?? 0);
  if (current < threshold) return { state: "waiting", levelsLeft: threshold - current };
  if (r.target === "attribute" && lockedAttributes(g.attributeXp).includes(r.attribute!)) return { state: "locked" };
  return { state: "ready" };
}

/** Rewards that can be claimed now, in creation order. */
export function readyRewards(rewards: ReadonlyMap<string, Reward>, g: RewardContext): Reward[] {
  return [...rewards.values()].filter((r) => !r.deleted && rewardStatus(r, g).state === "ready").sort((a, b) => (a.id < b.id ? -1 : 1));
}
