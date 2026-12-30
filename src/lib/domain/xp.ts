/**
 * XP and level rules, mostly taken from the Obsidian plugin.
 * Level curve: level N needs base × F(N) XP on top of the previous level, with the Fibonacci
 * numbers F = 1, 2, 3, 5, 8, … (level 1: 500, level 2: 1000, level 3: 1500, level 4: 2500, …).
 * The plugin used base × N!, which made the higher titles unreachable.
 */

import { ATTRIBUTES, type Attribute, type Difficulty } from "./events";

const XP_BASE_PER_LEVEL = 500;

/**
 * Attributes rise linearly: every level costs the same XP (thresholds 500, 1000, 1500, …).
 * Unlike the plugin, which used 100 × N! for attributes.
 */
const ATTRIBUTE_XP_PER_LEVEL = 500;

export function attributeLevel(xp: number): number {
  return Math.max(0, Math.floor(xp / ATTRIBUTE_XP_PER_LEVEL));
}

/** Total XP at which an attribute reaches `level`. */
export function attributeXpForLevel(level: number): number {
  return Math.max(0, level) * ATTRIBUTE_XP_PER_LEVEL;
}

/**
 * Maximum gap between the highest and the lowest attribute level. An attribute that reaches
 * this gap is locked: its quests earn no XP until the lowest attribute catches up. This keeps
 * players from raising a single attribute only.
 */
export const MAX_ATTRIBUTE_GAP = 5;

/** Running XP totals during the projection (quests and rituals combined). */
export interface XpTotals {
  total: number;
  byAttribute: Record<Attribute, number>;
}

export function emptyXpTotals(): XpTotals {
  return { total: 0, byAttribute: Object.fromEntries(ATTRIBUTES.map((a) => [a, 0])) as Record<Attribute, number> };
}

export function lockedAttributes(attributeXp: Readonly<Record<Attribute, number>>): Attribute[] {
  const levels = ATTRIBUTES.map((a) => attributeLevel(attributeXp[a]));
  const min = Math.min(...levels);
  return ATTRIBUTES.filter((_, i) => levels[i] - min >= MAX_ATTRIBUTE_GAP);
}

/** Attributes at the lowest level, i.e. the ones that have to catch up. */
export function lowestAttributes(attributeXp: Readonly<Record<Attribute, number>>): Attribute[] {
  const levels = ATTRIBUTES.map((a) => attributeLevel(attributeXp[a]));
  const min = Math.min(...levels);
  return ATTRIBUTES.filter((_, i) => levels[i] === min);
}

export const QUEST_XP: Readonly<Record<Difficulty, number>> = {
  trivial: 10,
  easy: 25,
  normal: 50,
  hard: 100,
  legendary: 250,
};

/** Base XP per ritual execution (as in the plugin). */
const RITUAL_XP: Readonly<Record<Difficulty, number>> = {
  trivial: 5,
  easy: 10,
  normal: 20,
  hard: 35,
  legendary: 50,
};

/** At most double base XP. */
const STREAK_CAP = 2.0;

/**
 * Streak factor from the plugin: 1 + √streak × 0.1, capped at STREAK_CAP. Rises noticeably at
 * first, then flattens; the cap is reached at a streak of 100.
 */
export function streakMultiplier(streak: number): number {
  return Math.min(1 + Math.sqrt(Math.max(0, streak)) * 0.1, STREAK_CAP);
}

/** XP for one ritual execution; `streak` includes this execution. */
export function ritualXp(difficulty: Difficulty, streak: number): number {
  return Math.round(RITUAL_XP[difficulty] * streakMultiplier(streak));
}

/** Highest computed level; guards against endless loops with absurd values. */
const LEVEL_CAP = 100;

/** Fibonacci number F(n) with F(1) = 1, F(2) = 2, capped at Number.MAX_SAFE_INTEGER */
function fibonacci(n: number): number {
  let [previous, current] = [1, 1];
  for (let i = 1; i < n; i++) {
    [previous, current] = [current, previous + current];
    if (current > Number.MAX_SAFE_INTEGER) return Number.MAX_SAFE_INTEGER;
  }
  return current;
}

/** XP needed to go from level N−1 to level N. */
export function xpForLevel(level: number, base = XP_BASE_PER_LEVEL): number {
  return level <= 0 ? 0 : base * fibonacci(level);
}

/** Total XP needed for level N, starting from 0. */
export function totalXpForLevel(level: number, base = XP_BASE_PER_LEVEL): number {
  let total = 0;
  for (let k = 1; k <= level; k++) total += xpForLevel(k, base);
  return total;
}

export function levelFromXp(totalXp: number, base = XP_BASE_PER_LEVEL): number {
  let level = 0;
  let cumulative = 0;
  while (level < LEVEL_CAP) {
    const next = xpForLevel(level + 1, base);
    if (cumulative + next > totalXp) break;
    cumulative += next;
    level++;
  }
  return level;
}

export function xpToNextLevel(totalXp: number, base = XP_BASE_PER_LEVEL): number {
  const threshold = totalXpForLevel(levelFromXp(totalXp, base) + 1, base);
  return Math.max(0, threshold - totalXp);
}

/**
 * Translation key of the title for a level: `title.0` … `title.8`, from level 9 on dan grades
 * (level 9 = 1st dan).
 */
export function levelTitleKey(level: number): { key: string; dan?: number } {
  if (level <= 8) return { key: `title.${Math.max(0, level)}` };
  return { key: "title.dan", dan: level - 8 };
}
