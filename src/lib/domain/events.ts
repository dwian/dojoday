/**
 * Event definitions. Events are the single source of truth: every change is stored as an
 * immutable event and exchanged between devices. Game state (quests, XP, levels) is always
 * derived from them by `projectGame` in game.ts.
 */

import { v7 as uuidv7 } from "uuid";
import { formatHlc, parseHlc, type Hlc } from "./hlc";

/**
 * Schema version written into every event. Bump it for every new event type or payload change:
 * older app versions then keep such events stored but skip them and ask for an update
 * (see `requiresNewerApp`), instead of misreading them.
 */
const EVENT_SCHEMA_VERSION = 3;

const KNOWN_EVENT_TYPES: ReadonlySet<string> = new Set<EventType>([
  "quest.created",
  "quest.updated",
  "quest.completed",
  "quest.deleted",
  "quest.restored",
  "profile.updated",
  "ritual.created",
  "ritual.updated",
  "ritual.performed",
  "ritual.deleted",
  "ritual.restored",
  "ritual.stepSet",
  "ritual.stepRemoved",
  "ritual.stepChecked",
  "recurring.created",
  "recurring.updated",
  "recurring.deleted",
  "recurring.restored",
  "recurring.skipped",
  "campaign.created",
  "campaign.updated",
  "campaign.deleted",
  "campaign.restored",
  "campaign.rewardClaimed",
  "campaign.activated",
  "reward.created",
  "reward.updated",
  "reward.claimed",
  "reward.deleted",
  "reward.restored",
  "game.reset",
  "game.restored",
]);

/**
 * True if this app version cannot interpret the event (newer schema or unknown type).
 * The event store keeps such events so they are applied after an update.
 */
export function requiresNewerApp(e: { v: number; type: string }): boolean {
  return e.v > EVENT_SCHEMA_VERSION || !KNOWN_EVENT_TYPES.has(e.type);
}

export type Difficulty = "trivial" | "easy" | "normal" | "hard" | "legendary";

export const DIFFICULTIES: readonly Difficulty[] = [
  "trivial",
  "easy",
  "normal",
  "hard",
  "legendary",
];

/**
 * Salutation used to pick gendered wording in translations (male, female, diverse, none).
 * The codes are part of the data format and must not change.
 */
export type Salutation = "m" | "w" | "d" | "x";

export const SALUTATIONS: readonly Salutation[] = ["m", "w", "d", "x"];

/** Weekly supervision window ("Lagerfeuer"): `days` 0 = Monday … 6 = Sunday, `start` "HH:MM". */
export interface SupervisionWindow {
  days: number[];
  start: string;
  minutes: number;
}

/** Overdue quests on "Today": always shown, or only during the supervision windows. */
export interface OverdueSettings {
  mode: "show" | "supervision";
  windows: SupervisionWindow[];
}

interface ProfileFields {
  salutation: Salutation;
  /** ID of the skygate campaign (at most one), shown on the character card */
  skygate: string | null;
  /** Replaced as a whole (schema version 3) */
  overdue: OverdueSettings;
}

/** Entity ID for events that affect the whole game state (`game.reset`, `game.restored`). */
export const GAME_ENTITY = "game";

/** Entity ID of the single profile. */
export const PROFILE_ENTITY = "profile";

/** Character attributes. The codes are part of the data format; display names live in de.ts. */
export type Attribute = "body" | "mind" | "charisma" | "craft" | "knowledge";

export const ATTRIBUTES: readonly Attribute[] = ["body", "mind", "charisma", "craft", "knowledge"];

/** Default attribute for new quests ("mind", as in the Obsidian plugin). */
export const DEFAULT_QUEST_ATTRIBUTE: Attribute = "mind";

export function isAttribute(v: unknown): v is Attribute {
  return typeof v === "string" && (ATTRIBUTES as readonly string[]).includes(v);
}

/**
 * JDIs ("just do it") are short tasks: always trivial, earn only total XP, no attribute.
 * The kind is fixed at creation.
 */
export type QuestKind = "quest" | "jdi";

export interface QuestFields {
  title: string;
  difficulty: Difficulty;
  attribute: Attribute;
  /** Due date, local time, "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM"; null removes it */
  due?: string | null;
  /** Scheduled (start) date, same format as `due`; until then the entry can be hidden */
  scheduled?: string | null;
}

/** Fixed at creation. */
export type Frequency = "daily" | "weekly" | "monthly" | "yearly";

export const FREQUENCIES: readonly Frequency[] = ["daily", "weekly", "monthly", "yearly"];

/** Default attribute for new rituals ("body", as in the Obsidian plugin). */
export const DEFAULT_RITUAL_ATTRIBUTE: Attribute = "body";

/**
 * Targets per period offered by RitualForm. Larger values from (possibly foreign) events are
 * clamped to the last option.
 */
export const TIMES_OPTIONS: Readonly<Record<Frequency, readonly number[]>> = {
  daily: [1, 2, 3, 5, 10],
  weekly: [1, 2, 3, 4, 5],
  monthly: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  yearly: Array.from({ length: 30 }, (_, i) => i + 1),
};

/** Checklist item of a ritual */
export interface RitualStep {
  id: string;
  title: string;
}

export interface RitualFields {
  title: string;
  difficulty: Difficulty;
  attribute: Attribute;
}

export type RecurrenceUnit = "day" | "week" | "month" | "year";

export const RECURRENCE_UNITS: readonly RecurrenceUnit[] = ["day", "week", "month", "year"];

/** Next occurrence is based on the calendar or on the completion of the previous one. */
export type RecurrenceAnchor = "calendar" | "completion";

/** Editable fields of a recurring quest template. */
export interface RecurringFields {
  title: string;
  difficulty: Difficulty;
  attribute: Attribute;
  /** Repeat every `every` units (≥ 1) */
  every: number;
  unit: RecurrenceUnit;
  anchor: RecurrenceAnchor;
}

/**
 * Campaign colors. The codes are part of the data format; the actual colors are the CSS
 * variables `--campaign-<code>` in +layout.svelte.
 */
export type CampaignColor = "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "pink";

export const CAMPAIGN_COLORS: readonly CampaignColor[] = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
];

export function isCampaignColor(v: unknown): v is CampaignColor {
  return typeof v === "string" && (CAMPAIGN_COLORS as readonly string[]).includes(v);
}

export interface CampaignFields {
  title: string;
  color: CampaignColor;
}

/** Fields of a reward that can change; target, attribute and campaign are fixed at creation. */
export interface RewardFields {
  title: string;
  /** Level that makes it ready (character and attribute), 1…999 */
  level: number;
  /** Recurring every this many levels; null = once */
  every: number | null;
}

/** Payload type per event type. */
export interface EventPayloads {
  /** `template` is set for occurrences of a recurring quest and never changes. */
  "quest.created": Omit<QuestFields, "attribute"> & {
    /** Missing in events from before attributes existed; DEFAULT_QUEST_ATTRIBUTE applies. */
    attribute?: Attribute;
    /** Missing for regular quests. */
    kind?: QuestKind;
    template?: string;
    /** Set only at creation. */
    campaign?: string;
    /** Predecessor in the same campaign; ignored without `campaign`. */
    after?: string | null;
  };
  /** Changed fields only. `after` sets the predecessor of a campaign quest. */
  "quest.updated": Partial<QuestFields> & { after?: string | null };
  "quest.completed": Record<string, never>;
  "quest.deleted": Record<string, never>;
  /** Restored from the trash. */
  "quest.restored": Record<string, never>;
  /** Changed fields only. */
  "profile.updated": Partial<ProfileFields>;
  /**
   * Target per period (default 1): `timesPerDay` for daily, `timesPerPeriod` for weekly,
   * monthly and yearly rituals.
   * `steps`: checklist items, unordered.
   */
  "ritual.created": RitualFields & {
    frequency: Frequency;
    timesPerDay?: number;
    timesPerPeriod?: number;
    steps?: RitualStep[];
  };
  /** Changed fields only. Frequency and target cannot change. */
  "ritual.updated": Partial<RitualFields>;
  /** Ritual day of the execution (see days.ts), determined on the performing device. */
  "ritual.performed": { day: string };
  "ritual.deleted": Record<string, never>;
  "ritual.restored": Record<string, never>;
  /** Creates or renames a checklist item. */
  "ritual.stepSet": RitualStep;
  "ritual.stepRemoved": { id: string };
  /**
   * Checks or unchecks a checklist item on ritual day `day`. Applies to the current execution;
   * a counted execution clears the checklist.
   */
  "ritual.stepChecked": { id: string; day: string; checked: boolean };
  /**
   * `start`: due date of the first occurrence, same format as `due`.
   * `first`: existing quest that becomes the first occurrence ("repeat" chosen while editing);
   * without it the first occurrence is created as quest `<template>:1`.
   */
  "recurring.created": RecurringFields & { start: string; first?: string };
  /** Changed fields only; applies to future occurrences. */
  "recurring.updated": Partial<RecurringFields>;
  /** Ends the series. */
  "recurring.deleted": Record<string, never>;
  /** Resumes the series. */
  "recurring.restored": Record<string, never>;
  /** Skips future occurrence number `index`, e.g. deleted in the calendar. */
  "recurring.skipped": { index: number };
  /**
   * `planned`: created as a planned campaign, activated later by `campaign.activated` (schema
   * version 3). Campaigns without it were created before and count as active.
   */
  "campaign.created": CampaignFields & {
    planned?: boolean;
    /** Free-text reward of schema versions 1 and 2; ignored, see `reward.created` */
    reward?: string;
  };
  /** Changed fields only. */
  "campaign.updated": Partial<CampaignFields> & { reward?: string };
  /** Moves the campaign and all its open quests to the trash. */
  "campaign.deleted": Record<string, never>;
  "campaign.restored": Record<string, never>;
  /** Claimed free-text reward of schema versions 1 and 2; ignored. */
  "campaign.rewardClaimed": Record<string, never>;
  /** A planned campaign becomes active. Added in schema version 3. */
  "campaign.activated": Record<string, never>;
  /**
   * Reward (schema version 3). `target` with `attribute` or `campaign` is fixed at creation;
   * `level` and `every` apply to character and attribute only.
   */
  "reward.created": Partial<RewardFields> & {
    title: string;
    target: "character" | "attribute" | "campaign";
    attribute?: Attribute;
    campaign?: string;
  };
  /** Changed fields only. */
  "reward.updated": Partial<RewardFields>;
  /** Claimed once more; a recurring reward moves on to its next threshold. */
  "reward.claimed": Record<string, never>;
  "reward.deleted": Record<string, never>;
  "reward.restored": Record<string, never>;
  /**
   * Resets XP and streaks; completed entries, trash, ended series and completed campaigns are
   * dropped. The lists name the open entries that are *removed* in addition (not the kept
   * ones), so entries created offline on another device survive. Campaigns are removed with
   * all their quests, series with their open occurrence.
   */
  "game.reset": { quests: string[]; rituals: string[]; templates: string[]; campaigns: string[] };
  /**
   * Back to the state of a backup (see restore.ts): events after `until` (HLC of the backup's
   * newest event) up to this event are hidden on all devices. Added in schema version 2.
   */
  "game.restored": { until: string };
}

export type EventType = keyof EventPayloads;

export interface DomainEvent<T extends EventType = EventType> {
  /** UUIDv7 */
  readonly id: string;
  /** ID of the device that created the event */
  readonly device: string;
  /** HLC as text, see `formatHlc` */
  readonly hlc: string;
  readonly type: T;
  /** ID of the affected entity */
  readonly entity: string;
  readonly data: EventPayloads[T];
  /** Schema version */
  readonly v: number;
}

/** Any event; `type` determines the type of `data`. */
export type AnyEvent = { [T in EventType]: DomainEvent<T> }[EventType];

/**
 * Checks the shape of an event read from outside (log file, backup): required fields and an HLC
 * written by the event's own device. The game logic validates the payload.
 */
export function isEventShape(e: unknown): e is AnyEvent {
  if (typeof e !== "object" || e === null) return false;
  const r = e as Record<string, unknown>;
  if (
    typeof r.id !== "string" ||
    typeof r.device !== "string" ||
    typeof r.hlc !== "string" ||
    typeof r.type !== "string" ||
    typeof r.entity !== "string" ||
    typeof r.v !== "number" ||
    typeof r.data !== "object" ||
    r.data === null
  ) {
    return false;
  }
  try {
    return parseHlc(r.hlc).node === r.device;
  } catch {
    return false;
  }
}

/** The HLC must be advanced with `tick` beforehand. */
export function createEvent<T extends EventType>(
  type: T,
  entity: string,
  data: EventPayloads[T],
  hlc: Hlc,
): DomainEvent<T> {
  return {
    id: uuidv7(),
    device: hlc.node,
    hlc: formatHlc(hlc),
    type,
    entity,
    data,
    v: EVENT_SCHEMA_VERSION,
  };
}

export function newEntityId(): string {
  return uuidv7();
}

/**
 * Sorts events by HLC and drops duplicate IDs (an event may arrive twice through sync).
 * The text form of the HLC sorts like the HLC itself; the ID only breaks ties to keep the
 * order deterministic.
 */
export function orderEvents<E extends DomainEvent>(events: Iterable<E>): E[] {
  const unique = new Map<string, E>();
  for (const e of events) if (!unique.has(e.id)) unique.set(e.id, e);
  return [...unique.values()].sort((a, b) =>
    a.hlc < b.hlc ? -1 : a.hlc > b.hlc ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
}
