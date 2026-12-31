/**
 * The only interface between UI and game logic. It turns user actions into events, stores them
 * and returns the derived state. Pages reach it through `session.act` (session.svelte.ts);
 * neither SQL nor the event format is visible to the UI.
 */

import { v4 as uuidv4 } from "uuid";
import {
  createEvent,
  newEntityId,
  type AnyEvent,
  type EventPayloads,
  type EventType,
  type QuestFields,
  type Salutation,
  PROFILE_ENTITY,
  GAME_ENTITY,
  DEFAULT_QUEST_ATTRIBUTE,
  requiresNewerApp,
  type Attribute,
  DEFAULT_RITUAL_ATTRIBUTE,
  type Frequency,
  type RitualFields,
  type RecurringFields,
  type CampaignFields,
  type RewardFields,
  type OverdueSettings,
  isAttribute,
} from "../domain/events";
import { resetCandidates } from "../domain/reset";
import { campaignQuests, campaignStatus, predecessorOptions, runningCampaigns, withinCampaignLimit } from "../domain/campaigns";
import { rewardLevel, rewardStatus, type RewardTarget } from "../domain/rewards";
import { rewardsLocked } from "../domain/supervisionLock";
import { overdueSettings } from "../domain/profile";
import { formatHlc, initialHlc, parseHlc, receive, tick, type Hlc } from "../domain/hlc";
import { projectProfile, type Profile } from "../domain/profile";
import { ritualDay } from "../domain/days";
import { isDateTimeValue } from "../domain/schedule";
import { occurrenceNumber, pendingOccurrences } from "../domain/recurring";
import { projectGame, type GameState } from "../domain/game";
import { journeys, visibleEvents, type Journey } from "../domain/restore";
import { MIN_PERFORM_GAP_MS, blockedToday, checkedToday, ritualStatus } from "../domain/rituals";
import type { EventStore } from "../storage/eventStore";

export type Clock = () => number;

/** Violated game rule; the UI shows the translation `error.<code>`. */
export class DomainError extends Error {
  constructor(
    readonly code: "campaignLimit" | "campaignNotActive" | "campaignCompleted" | "campaignPlanned" | "campaignEmpty" | "rewardsLocked",
  ) {
    super(code);
    this.name = "DomainError";
  }
}

export interface AppState extends GameState {
  readonly profile: Profile;
}

export class AppService {
  private hlc: Hlc;
  private events: AnyEvent[];

  private newerSeen: boolean;

  private constructor(
    private readonly store: EventStore,
    private readonly now: Clock,
    readonly deviceId: string,
    events: AnyEvent[],
    newerCount: number,
    maxHlc: string | null,
  ) {
    this.events = events;
    this.newerSeen = newerCount > 0;
    // The clock is not stored but derived from the newest known event on start, so it can
    // never fall behind the log.
    const start = initialHlc(deviceId);
    this.hlc = maxHlc ? receive(start, parseHlc(maxHlc), now()) : start;
  }

  static async open(store: EventStore, now: Clock = Date.now): Promise<AppService> {
    const deviceId = await store.metaGetOrInit("device_id", uuidv4());
    const [{ events, newerCount }, maxHlc] = await Promise.all([store.load(), store.maxHlc()]);
    // maxHlc includes events of newer versions, so the clock stays ahead of them too.
    return new AppService(store, now, deviceId, events, newerCount, maxHlc);
  }

  /**
   * True if events or sync files exist that only a newer app version can read. The start page
   * then asks for an update; the app stays usable.
   */
  get updateRequired(): boolean {
    return this.newerSeen;
  }

  /** Called by the sync engine when a log file has a newer format. */
  markUpdateRequired(): void {
    this.newerSeen = true;
  }

  /**
   * Takes over events from other devices (called by the sync engine). Known events are ignored;
   * events of newer versions are stored but not applied. Returns the number of new events.
   */
  async ingest(events: AnyEvent[]): Promise<number> {
    let added = 0;
    for (const e of events) {
      if (!(await this.store.append(e))) continue;
      added++;
      // The local clock must stay ahead of every known event.
      this.hlc = receive(this.hlc, parseHlc(e.hlc), this.now());
      if (requiresNewerApp(e)) this.newerSeen = true;
      else this.events.push(e);
    }
    return added;
  }

  /** Own events after the given HLC (null: all), sorted; the sync engine uploads these. */
  ownEventsAfter(hlc: string | null): AnyEvent[] {
    return this.events
      .filter((e) => e.device === this.deviceId && (hlc === null || e.hlc > hlc))
      .sort((a, b) => (a.hlc < b.hlc ? -1 : a.hlc > b.hlc ? 1 : 0));
  }

  state(): AppState {
    const visible = visibleEvents(this.events);
    return { ...projectGame(visible), profile: projectProfile(visible) };
  }

  /** Overdue quests on "Today" and the supervision windows; synced to all devices. */
  async setOverdue(settings: OverdueSettings): Promise<void> {
    const next = overdueSettings(settings);
    if (!next || JSON.stringify(next) === JSON.stringify(this.state().profile.overdue)) return;
    await this.emit("profile.updated", PROFILE_ENTITY, { overdue: next });
  }

  /** Three missed supervisions in a row lock all rewards (see supervisionLock.ts). */
  rewardsLocked(now = new Date(this.now())): boolean {
    const visible = visibleEvents(this.events);
    const { overdue, supervisionSince } = projectProfile(visible);
    if (overdue.mode !== "supervision" || supervisionSince === null) return false;
    return rewardsLocked(visible, overdue.windows, supervisionSince, now);
  }

  async setSalutation(salutation: Salutation): Promise<void> {
    if (this.state().profile.salutation === salutation) return;
    await this.emit("profile.updated", PROFILE_ENTITY, { salutation });
  }

  /**
   * Sets the skygate campaign (null: none). Only an active campaign can be it. There is at most
   * one; the previous one becomes a regular campaign, which must not exceed the campaign limit.
   */
  async setSkygate(campaign: string | null): Promise<void> {
    const state = this.state();
    if (state.profile.skygate === campaign) return;
    if (campaign !== null) {
      const c = state.campaigns.get(campaign);
      if (!c || c.deleted || campaignStatus(c, state.quests) !== "active") throw new DomainError("campaignNotActive");
    }
    this.checkCampaignLimit(runningCampaigns(state.campaigns, state.quests), campaign);
    await this.emit("profile.updated", PROFILE_ENTITY, { skygate: campaign });
  }

  /** Throws `DomainError("campaignLimit")` if the planned state exceeds the limit. */
  private checkCampaignLimit(running: Set<string>, skygate: string | null): void {
    if (!withinCampaignLimit(running, skygate)) throw new DomainError("campaignLimit");
  }

  /** A completed campaign has reached its goal: neither it nor its quests change any more. */
  private checkChangeable(campaign: string | null): void {
    if (!campaign) return;
    const state = this.state();
    const c = state.campaigns.get(campaign);
    if (c && campaignStatus(c, state.quests) === "completed") throw new DomainError("campaignCompleted");
  }

  /** Without attribute the default ("mind") applies. */
  async create(fields: Omit<QuestFields, "attribute"> & { attribute?: Attribute }): Promise<string> {
    const id = newEntityId();
    const { due, scheduled, title, difficulty } = fields;
    await this.emit("quest.created", id, {
      title,
      difficulty,
      attribute: fields.attribute ?? DEFAULT_QUEST_ATTRIBUTE,
      // Store valid dates only; empty fields are omitted.
      ...(due && isDateTimeValue(due) ? { due } : {}),
      ...(scheduled && isDateTimeValue(scheduled) ? { scheduled } : {}),
    });
    return id;
  }

  /** JDIs are always trivial and have no attribute and no dates. */
  async createJdi(title: string): Promise<string | null> {
    const trimmed = title.trim();
    if (!trimmed) return null;
    const id = newEntityId();
    await this.emit("quest.created", id, { title: trimmed, difficulty: "trivial", kind: "jdi" });
    return id;
  }

  /**
   * Only fields that actually change are stored. Conflicts are resolved per field, so an
   * unchanged field sent along would overwrite a concurrent change on another device.
   */
  async update(id: string, changes: Partial<QuestFields>): Promise<void> {
    const current = this.state().quests.get(id);
    if (!current) return;
    this.checkChangeable(current.campaign);
    // JDIs: only the title can change
    if (current.kind === "jdi") changes = { title: changes.title };
    const diff: Partial<QuestFields> = {};
    if (changes.title !== undefined) {
      const title = changes.title.trim();
      if (title && title !== current.title) diff.title = title;
    }
    if (changes.difficulty !== undefined && changes.difficulty !== current.difficulty) {
      diff.difficulty = changes.difficulty;
    }
    if (changes.attribute !== undefined && changes.attribute !== current.attribute) {
      diff.attribute = changes.attribute;
    }
    // Dates: empty text or null removes them; invalid values are not stored.
    for (const field of ["due", "scheduled"] as const) {
      const v = changes[field];
      if (v === undefined) continue;
      const next = v && isDateTimeValue(v) ? v : null;
      if (next !== current[field]) diff[field] = next;
    }
    if (Object.keys(diff).length === 0) return;
    await this.emit("quest.updated", id, diff);
  }

  async complete(id: string): Promise<void> {
    const state = this.state();
    const q = state.quests.get(id);
    // Completing an already completed quest creates no further event.
    if (q?.completedAt) return;
    const c = q?.campaign ? state.campaigns.get(q.campaign) : undefined;
    if (c && !c.active) throw new DomainError("campaignPlanned");
    await this.emit("quest.completed", id, {});
    await this.ensureRecurring();
  }

  async delete(id: string): Promise<void> {
    this.checkChangeable(this.state().quests.get(id)?.campaign ?? null);
    await this.emit("quest.deleted", id, {});
    // For occurrences, deleting means "skip this time": the next one is created.
    await this.ensureRecurring();
  }

  async restore(id: string): Promise<void> {
    // An open quest would reopen its completed campaign.
    const q = this.state().quests.get(id);
    if (q?.campaign && !q.completedAt) this.checkChangeable(q.campaign);
    await this.emit("quest.restored", id, {});
  }

  // ── Reset ───────────────────────────────────────────────────────────────────

  /**
   * Resets XP and streaks and empties trash and completed lists. Of the open entries (see
   * `resetCandidates`) those in `keep` survive; the event lists the removed ones. Salutation and
   * sync settings are not touched.
   */
  async reset(keep: ReadonlySet<string>): Promise<void> {
    const c = resetCandidates(this.state());
    const drop = (items: { id: string }[]) => items.filter((i) => !keep.has(i.id)).map((i) => i.id);
    await this.emit("game.reset", GAME_ENTITY, {
      quests: [...drop(c.jdis), ...drop(c.quests)],
      rituals: drop(c.rituals),
      templates: drop(c.templates),
      campaigns: drop(c.campaigns),
    });
  }

  // ── Backup ──────────────────────────────────────────────────────────────────

  /** Content of a backup: all stored events, including those only a newer app version can read. */
  backupEvents(): Promise<AnyEvent[]> {
    return this.store.all();
  }

  /** After a data loss: takes over the events of a backup; existing events stay. */
  importBackup(events: AnyEvent[]): Promise<number> {
    return this.ingest(events);
  }

  // ── Time machine ────────────────────────────────────────────────────────────

  /** Hides everything after `until` on all devices (see restore.ts). `until` must lie in the past. */
  async travelTo(until: string): Promise<void> {
    if (until >= formatHlc(this.hlc)) return;
    await this.emit("game.restored", GAME_ENTITY, { until });
  }

  /** State after a journey to `until`, without making it. */
  previewTravel(until: string): AppState {
    const visible = visibleEvents(this.events, { until });
    return { ...projectGame(visible), profile: projectProfile(visible) };
  }

  journeys(): Journey[] {
    return journeys(this.events);
  }

  // ── Campaigns ───────────────────────────────────────────────────────────────

  /** New campaigns are planned; any number of them is allowed. */
  async createCampaign(fields: CampaignFields): Promise<string | null> {
    const title = fields.title.trim();
    if (!title) return null;
    const id = newEntityId();
    await this.emit("campaign.created", id, { title, color: fields.color, planned: true });
    return id;
  }

  /**
   * Activates a planned campaign, optionally as the skygate campaign. Fails with `campaignLimit`
   * if four regular campaigns are active already (and, as skygate, if the previous skygate
   * campaign would become the fifth).
   */
  async activateCampaign(id: string, skygate = false): Promise<void> {
    const state = this.state();
    const c = state.campaigns.get(id);
    if (!c || c.deleted || c.active) return;
    if (campaignQuests(id, state.quests).length === 0) throw new DomainError("campaignEmpty");
    const running = runningCampaigns(state.campaigns, state.quests).add(id);
    this.checkCampaignLimit(running, skygate ? id : state.profile.skygate);
    await this.emit("campaign.activated", id, {});
    if (skygate) await this.emit("profile.updated", PROFILE_ENTITY, { skygate: id });
  }

  /** Only actual changes are stored. */
  async updateCampaign(id: string, changes: Partial<CampaignFields>): Promise<void> {
    const current = this.state().campaigns.get(id);
    if (!current) return;
    this.checkChangeable(id);
    const diff: Partial<CampaignFields> = {};
    if (changes.title !== undefined) {
      const title = changes.title.trim();
      if (title && title !== current.title) diff.title = title;
    }
    if (changes.color !== undefined && changes.color !== current.color) diff.color = changes.color;
    if (Object.keys(diff).length === 0) return;
    await this.emit("campaign.updated", id, diff);
  }

  /** Moves the campaign and all its open quests to the trash. */
  async deleteCampaign(id: string): Promise<void> {
    await this.emit("campaign.deleted", id, {});
  }

  async restoreCampaign(id: string): Promise<void> {
    const state = this.state();
    const c = state.campaigns.get(id);
    if (c && campaignStatus(c, state.quests) === "active") {
      this.checkCampaignLimit(runningCampaigns(state.campaigns, state.quests).add(id), state.profile.skygate);
    }
    await this.emit("campaign.restored", id, {});
  }

  // ── Rewards ─────────────────────────────────────────────────────────────────

  /**
   * Character and attribute rewards need a level (1…999), optionally recurring every `every`
   * levels; campaign rewards become ready when the campaign is completed.
   */
  async createReward(
    fields: RewardFields & { target: RewardTarget; attribute?: Attribute; campaign?: string },
  ): Promise<string | null> {
    const title = fields.title.trim();
    if (!title) return null;
    const id = newEntityId();
    if (fields.target === "campaign") {
      const c = fields.campaign ? this.state().campaigns.get(fields.campaign) : undefined;
      if (!c || c.deleted) return null;
      await this.emit("reward.created", id, { title, target: "campaign", campaign: c.id });
      return id;
    }
    const level = rewardLevel(fields.level);
    if (level === null) return null;
    if (fields.target === "attribute" && !isAttribute(fields.attribute)) return null;
    await this.emit("reward.created", id, {
      title,
      target: fields.target,
      ...(fields.target === "attribute" ? { attribute: fields.attribute } : {}),
      level,
      every: rewardLevel(fields.every),
    });
    return id;
  }

  /** Only actual changes are stored; invalid levels are ignored. */
  async updateReward(id: string, changes: Partial<RewardFields>): Promise<void> {
    const current = this.state().rewards.get(id);
    if (!current) return;
    const diff: Partial<RewardFields> = {};
    if (changes.title !== undefined) {
      const title = changes.title.trim();
      if (title && title !== current.title) diff.title = title;
    }
    if (current.target !== "campaign") {
      const level = rewardLevel(changes.level);
      if (level !== null && level !== current.level) diff.level = level;
      if (changes.every !== undefined) {
        const every = rewardLevel(changes.every);
        if (every !== current.every) diff.every = every;
      }
    }
    if (Object.keys(diff).length === 0) return;
    await this.emit("reward.updated", id, diff);
  }

  /** Only a ready reward can be claimed. */
  async claimReward(id: string): Promise<void> {
    const state = this.state();
    const r = state.rewards.get(id);
    if (!r || r.deleted || rewardStatus(r, state).state !== "ready") return;
    if (this.rewardsLocked()) throw new DomainError("rewardsLocked");
    await this.emit("reward.claimed", id, {});
  }

  async deleteReward(id: string): Promise<void> {
    await this.emit("reward.deleted", id, {});
  }

  async restoreReward(id: string): Promise<void> {
    await this.emit("reward.restored", id, {});
  }

  /** `after`: optional predecessor. */
  async createCampaignQuest(
    campaign: string,
    fields: QuestFields,
    after: string | null,
  ): Promise<string | null> {
    const state = this.state();
    const c = state.campaigns.get(campaign);
    if (!c || c.deleted) return null;
    const title = fields.title.trim();
    if (!title) return null;
    this.checkChangeable(campaign);
    const valid = after && predecessorOptions(campaign, state.quests).some((q) => q.id === after) ? after : null;
    const id = newEntityId();
    const { due, scheduled } = fields;
    await this.emit("quest.created", id, {
      title,
      difficulty: fields.difficulty,
      attribute: fields.attribute,
      campaign,
      ...(valid ? { after: valid } : {}),
      ...(due && isDateTimeValue(due) ? { due } : {}),
      ...(scheduled && isDateTimeValue(scheduled) ? { scheduled } : {}),
    });
    return id;
  }

  /** Rejects a predecessor that would create a cycle. */
  async setPredecessor(id: string, after: string | null): Promise<void> {
    const state = this.state();
    const q = state.quests.get(id);
    if (!q?.campaign || q.after === after) return;
    this.checkChangeable(q.campaign);
    if (after && !predecessorOptions(q.campaign, state.quests, q).some((p) => p.id === after)) return;
    await this.emit("quest.updated", id, { after });
  }

  // ── Recurring quests ────────────────────────────────────────────────────────

  /** Creates a template; the first occurrence (due at `start`) is created right away. */
  async createRecurring(fields: RecurringFields & { start: string }): Promise<string | null> {
    const title = fields.title.trim();
    if (!title || !isDateTimeValue(fields.start)) return null;
    const id = newEntityId();
    await this.emit("recurring.created", id, { ...fields, title });
    await this.ensureRecurring();
    return id;
  }

  /**
   * Turns an existing quest into the first occurrence of a new series; its due date becomes the
   * start. Not for JDIs, campaign quests, quests without due date or existing occurrences.
   */
  async makeRecurring(
    questId: string,
    repeat: Pick<RecurringFields, "every" | "unit" | "anchor">,
  ): Promise<string | null> {
    const q = this.state().quests.get(questId);
    if (!q || q.kind !== "quest" || q.template || q.campaign || q.deleted || q.completedAt || !q.due) return null;
    const id = newEntityId();
    await this.emit("recurring.created", id, {
      title: q.title,
      difficulty: q.difficulty,
      attribute: q.attribute,
      ...repeat,
      start: q.due,
      first: q.id,
    });
    await this.ensureRecurring();
    return id;
  }

  /** Applies to future occurrences. Only actual changes are stored. */
  async updateRecurring(id: string, changes: Partial<RecurringFields>): Promise<void> {
    const current = this.state().templates.get(id);
    if (!current) return;
    const diff: Partial<RecurringFields> = {};
    if (changes.title !== undefined) {
      const title = changes.title.trim();
      if (title && title !== current.title) diff.title = title;
    }
    for (const key of ["difficulty", "attribute", "every", "unit", "anchor"] as const) {
      if (changes[key] !== undefined && changes[key] !== current[key]) {
        (diff as Record<string, unknown>)[key] = changes[key];
      }
    }
    if (Object.keys(diff).length === 0) return;
    await this.emit("recurring.updated", id, diff);
  }

  /** Occurrences already created remain. */
  async endRecurring(id: string): Promise<void> {
    await this.emit("recurring.deleted", id, {});
  }

  /** Skips future occurrence `index`, e.g. after it was deleted in the calendar. */
  async skipRecurring(id: string, index: number): Promise<void> {
    const state = this.state();
    const t = state.templates.get(id);
    if (!t || t.skipped.includes(index)) return;
    await this.emit("recurring.skipped", id, { index });
    // If the occurrence already exists as an open quest (e.g. the previous one was completed
    // before the calendar deletion arrived), it is deleted and the next one created.
    for (const q of state.quests.values()) {
      if (q.template === id && occurrenceNumber(q.id, t) === index && !q.completedAt && !q.deleted) {
        await this.delete(q.id);
      }
    }
  }

  /** May create the next occurrence right away. */
  async resumeRecurring(id: string): Promise<void> {
    await this.emit("recurring.restored", id, {});
    await this.ensureRecurring();
  }

  /**
   * Creates due occurrences (at most one open per template). Called after completing or
   * deleting, on start and after a sync. The fixed ID `<template>:<k>` prevents duplicates
   * when two devices create the same occurrence.
   */
  async ensureRecurring(): Promise<number> {
    const state = this.state();
    const pending = pendingOccurrences(state.templates.values(), state.quests, this.today(), (q) =>
      q.completedAt ? ritualDay(new Date(parseHlc(q.completedAt).wall)) : null,
    );
    for (const p of pending) {
      await this.emit("quest.created", p.id, {
        title: p.title,
        difficulty: p.difficulty,
        attribute: p.attribute,
        template: p.template,
        due: p.due,
      });
    }
    return pending.length;
  }

  // ── Rituals ─────────────────────────────────────────────────────────────────

  /** Current ritual day (see days.ts). */
  today(): string {
    return ritualDay(new Date(this.now()));
  }

  /**
   * Without attribute "body" applies; `times`: target per period (default 1).
   * `steps`: titles of the checklist items; empty ones are skipped.
   */
  async createRitual(
    fields: Omit<RitualFields, "attribute"> & {
      attribute?: Attribute;
      frequency: Frequency;
      times?: number;
      steps?: string[];
    },
  ): Promise<string | null> {
    const title = fields.title.trim();
    if (!title) return null;
    const id = newEntityId();
    const steps = (fields.steps ?? []).map((t) => t.trim()).filter(Boolean).map((t) => ({ id: newEntityId(), title: t }));
    await this.emit("ritual.created", id, {
      title,
      difficulty: fields.difficulty,
      attribute: fields.attribute ?? DEFAULT_RITUAL_ATTRIBUTE,
      frequency: fields.frequency,
      ...(fields.frequency === "daily" ? { timesPerDay: fields.times ?? 1 } : { timesPerPeriod: fields.times ?? 1 }),
      ...(steps.length > 0 ? { steps } : {}),
    });
    return id;
  }

  /**
   * Applies the edited checklist from RitualForm: items without `id` are new, missing ones are
   * removed, changed titles renamed. Only actual changes are stored.
   */
  async setRitualSteps(id: string, steps: { id?: string; title: string }[]): Promise<void> {
    const r = this.state().rituals.get(id);
    if (!r) return;
    const keep = new Set(steps.filter((s) => s.id).map((s) => s.id!));
    for (const old of r.steps) {
      if (!keep.has(old.id)) await this.emit("ritual.stepRemoved", id, { id: old.id });
    }
    for (const s of steps) {
      const title = s.title.trim();
      if (!title) continue;
      if (!s.id) {
        await this.emit("ritual.stepSet", id, { id: newEntityId(), title });
      } else {
        const old = r.steps.find((o) => o.id === s.id);
        if (old && old.title !== title) await this.emit("ritual.stepSet", id, { id: s.id, title });
      }
    }
  }

  /**
   * Checks or unchecks a checklist item. Once all items are checked, the execution is recorded
   * as if the done button had been pressed.
   */
  async checkStep(ritualId: string, stepId: string, checked: boolean): Promise<void> {
    const r = this.state().rituals.get(ritualId);
    if (!r || r.deleted || !r.steps.some((s) => s.id === stepId)) return;
    const day = this.today();
    if (blockedToday(ritualStatus(r, day))) return;
    if (checkedToday(r, day).has(stepId) === checked) return;
    await this.emit("ritual.stepChecked", ritualId, { id: stepId, day, checked });
    const after = this.state().rituals.get(ritualId)!;
    if (checked && checkedToday(after, day).size === after.steps.length) await this.performRitual(ritualId);
  }

  /** Only actual changes are stored. */
  async updateRitual(id: string, changes: Partial<RitualFields>): Promise<void> {
    const current = this.state().rituals.get(id);
    if (!current) return;
    const diff: Partial<RitualFields> = {};
    if (changes.title !== undefined) {
      const title = changes.title.trim();
      if (title && title !== current.title) diff.title = title;
    }
    if (changes.difficulty !== undefined && changes.difficulty !== current.difficulty) diff.difficulty = changes.difficulty;
    if (changes.attribute !== undefined && changes.attribute !== current.attribute) diff.attribute = changes.attribute;
    if (Object.keys(diff).length === 0) return;
    await this.emit("ritual.updated", id, diff);
  }

  /**
   * Records an execution. Executions that obviously have no effect (target met, non-daily ritual
   * already performed today, less than 60 seconds after the last one) are not stored at all.
   * The game logic decides about XP.
   */
  async performRitual(id: string): Promise<void> {
    const r = this.state().rituals.get(id);
    if (!r || r.deleted) return;
    const day = this.today();
    if (blockedToday(ritualStatus(r, day))) return;
    if (r.lastAcceptedAt !== null && this.now() - r.lastAcceptedAt < MIN_PERFORM_GAP_MS) return;
    await this.emit("ritual.performed", id, { day });
  }

  async deleteRitual(id: string): Promise<void> {
    await this.emit("ritual.deleted", id, {});
  }

  async restoreRitual(id: string): Promise<void> {
    await this.emit("ritual.restored", id, {});
  }

  private async emit<T extends EventType>(type: T, entity: string, data: EventPayloads[T]) {
    const next = tick(this.hlc, this.now());
    const event = createEvent(type, entity, data, next) as AnyEvent;
    // Apply only after storing succeeded, so state and log stay consistent.
    await this.store.append(event);
    this.hlc = next;
    this.events.push(event);
  }
}
