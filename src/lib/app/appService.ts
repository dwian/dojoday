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
} from "../domain/events";
import { resetCandidates } from "../domain/reset";
import { campaignStatus, predecessorOptions, runningCampaigns, withinCampaignLimit } from "../domain/campaigns";
import { formatHlc, initialHlc, parseHlc, receive, tick, type Hlc } from "../domain/hlc";
import { projectProfile, type Profile } from "../domain/profile";
import { ritualDay } from "../domain/days";
import { isDateTimeValue } from "../domain/schedule";
import { occurrenceNumber, pendingOccurrences } from "../domain/recurring";
import { projectGame, type GameState } from "../domain/game";
import { journeys, visibleEvents, type Journey } from "../domain/restore";
import { MIN_PERFORM_GAP_MS, checkedToday } from "../domain/rituals";
import type { EventStore } from "../storage/eventStore";

export type Clock = () => number;

/** Violated game rule; the UI shows the translation `error.<code>`. */
export class DomainError extends Error {
  constructor(readonly code: "campaignLimit") {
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

  async setSalutation(salutation: Salutation): Promise<void> {
    if (this.state().profile.salutation === salutation) return;
    await this.emit("profile.updated", PROFILE_ENTITY, { salutation });
  }

  /**
   * Sets the skygate campaign (null: none). There is at most one; the previous one becomes a
   * regular campaign, which must not exceed the campaign limit.
   */
  async setSkygate(campaign: string | null): Promise<void> {
    const state = this.state();
    if (state.profile.skygate === campaign) return;
    this.checkCampaignLimit(runningCampaigns(state.campaigns, state.quests), campaign);
    await this.emit("profile.updated", PROFILE_ENTITY, { skygate: campaign });
  }

  /** Throws `DomainError("campaignLimit")` if the planned state exceeds the limit. */
  private checkCampaignLimit(running: Set<string>, skygate: string | null): void {
    if (!withinCampaignLimit(running, skygate)) throw new DomainError("campaignLimit");
  }

  /** Checks the limit if a change makes a completed campaign run again. */
  private checkReopen(campaign: string): void {
    const state = this.state();
    const running = runningCampaigns(state.campaigns, state.quests);
    if (running.has(campaign)) return;
    running.add(campaign);
    this.checkCampaignLimit(running, state.profile.skygate);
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

  /** JDIs are always trivial and have no attribute; dates can be added when editing. */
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
    // JDIs: title and dates can change, difficulty and attribute cannot
    if (current.kind === "jdi") changes = { title: changes.title, due: changes.due, scheduled: changes.scheduled };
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
    // Completing an already completed quest creates no further event.
    if (this.state().quests.get(id)?.completedAt) return;
    await this.emit("quest.completed", id, {});
    await this.ensureRecurring();
  }

  async delete(id: string): Promise<void> {
    await this.emit("quest.deleted", id, {});
    // For occurrences, deleting means "skip this time": the next one is created.
    await this.ensureRecurring();
  }

  async restore(id: string): Promise<void> {
    // Restoring an open quest reopens its completed campaign.
    const q = this.state().quests.get(id);
    if (q?.campaign && !q.completedAt) this.checkReopen(q.campaign);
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

  /** Fails with `campaignLimit` if four regular campaigns are already running. */
  async createCampaign(fields: CampaignFields, skygate = false): Promise<string | null> {
    const title = fields.title.trim();
    if (!title) return null;
    const state = this.state();
    const id = newEntityId();
    const running = runningCampaigns(state.campaigns, state.quests).add(id);
    this.checkCampaignLimit(running, skygate ? id : state.profile.skygate);
    await this.emit("campaign.created", id, { title, color: fields.color, reward: fields.reward.trim() });
    if (skygate) await this.emit("profile.updated", PROFILE_ENTITY, { skygate: id });
    return id;
  }

  /** Only actual changes are stored. */
  async updateCampaign(id: string, changes: Partial<CampaignFields>): Promise<void> {
    const current = this.state().campaigns.get(id);
    if (!current) return;
    const diff: Partial<CampaignFields> = {};
    if (changes.title !== undefined) {
      const title = changes.title.trim();
      if (title && title !== current.title) diff.title = title;
    }
    if (changes.color !== undefined && changes.color !== current.color) diff.color = changes.color;
    if (changes.reward !== undefined && changes.reward.trim() !== current.reward) diff.reward = changes.reward.trim();
    if (Object.keys(diff).length === 0) return;
    await this.emit("campaign.updated", id, diff);
  }

  /** Moves the campaign and all its open quests to the trash. */
  async deleteCampaign(id: string): Promise<void> {
    await this.emit("campaign.deleted", id, {});
  }

  async restoreCampaign(id: string): Promise<void> {
    const state = this.state();
    if (campaignStatus(id, state.quests) === "open") {
      this.checkCampaignLimit(runningCampaigns(state.campaigns, state.quests).add(id), state.profile.skygate);
    }
    await this.emit("campaign.restored", id, {});
  }

  async claimCampaignReward(id: string): Promise<void> {
    const c = this.state().campaigns.get(id);
    if (!c || c.rewardClaimedAt) return;
    await this.emit("campaign.rewardClaimed", id, {});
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
    // A new quest reopens a completed campaign.
    this.checkReopen(campaign);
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
   * Without attribute "body" applies; `timesPerDay` only for daily rituals.
   * `steps`: titles of the checklist items; empty ones are skipped.
   */
  async createRitual(
    fields: Omit<RitualFields, "attribute"> & {
      attribute?: Attribute;
      frequency: Frequency;
      timesPerDay?: number;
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
      ...(fields.frequency === "daily" ? { timesPerDay: fields.timesPerDay ?? 1 } : {}),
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
    if (r.frequency === "daily" && r.lastCountedDay === day) return; // daily target met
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
   * Records an execution. Executions that obviously have no effect (daily target met, less than
   * 60 seconds after the last one) are not stored at all. The game logic decides about XP.
   */
  async performRitual(id: string): Promise<void> {
    const r = this.state().rituals.get(id);
    if (!r || r.deleted) return;
    const day = this.today();
    if (r.frequency === "daily" && r.lastCountedDay === day) return;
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
