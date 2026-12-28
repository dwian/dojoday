<script lang="ts" module>
  import type { RecurrenceAnchor as A, RecurrenceUnit as U } from "../domain/events";
  /** Recurrence chosen when creating a quest */
  export interface Repeat {
    every: number;
    unit: U;
    anchor: A;
  }
</script>

<script lang="ts">
  // Form for new and edited quests and JDIs, used inline in lists and on the "new quest" page.
  // Narrow: title with buttons, then difficulty and attribute, then dates.
  // Wide: title, selects and buttons in one row, dates below.
  import { onDestroy } from "svelte";
  import { session } from "../app/session.svelte";
  import {
    ATTRIBUTES,
    DEFAULT_QUEST_ATTRIBUTE,
    DIFFICULTIES,
    RECURRENCE_UNITS,
    type Attribute,
    type RecurrenceAnchor,
    type RecurrenceUnit,
    type Difficulty,
    type QuestFields,
  } from "../domain/events";
  import { dueBeforeScheduled, formatDateTime, parseDateTime } from "../domain/schedule";
  import AfterSelect, { type AfterOption } from "./AfterSelect.svelte";
  import DateTimeInput from "./DateTimeInput.svelte";
  import EnumSelect from "./EnumSelect.svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    /** Initial values; without them an empty form for a new entry. */
    initial?: QuestFields;
    /** Hide difficulty and attribute (JDIs, completed quests). */
    titleOnly?: boolean;
    /** Offer the calendar button for due and scheduled dates. */
    dates?: boolean;
    /** Offer "repeat" with the dates (creating or editing regular quests only). */
    repeatable?: boolean;
    submitLabel: string;
    /** Placeholder of the title field; default "Neue Quest". */
    placeholder?: string;
    /** If set, a campaign select is shown (optional, "no campaign"). */
    campaignChoices?: { id: string; title: string }[];
    /** Fixed campaign (campaign page); without `campaignChoices` no select is shown. */
    campaign?: string | null;
    /** Possible predecessors for a campaign; required for the predecessor select. */
    afterOptions?: (campaign: string) => AfterOption[];
    /** Default predecessor for new quests once a campaign is chosen. */
    defaultAfter?: (campaign: string) => string | null;
    /** Focus the title field on open; default: when editing. */
    autofocus?: boolean;
    /** Own page: labels on the left, fields stacked on the right, dates always visible. */
    stacked?: boolean;
    /** Initial predecessor when editing */
    initialAfter?: string | null;
    onsubmit: (fields: QuestFields & { repeat?: Repeat; campaign?: string | null; after?: string | null }) => void | Promise<void>;
    /** If set, a cancel button is shown. */
    oncancel?: () => void;
  }

  let {
    initial,
    titleOnly = false,
    dates = false,
    repeatable = false,
    submitLabel,
    placeholder,
    campaignChoices,
    campaign: fixedCampaign = null,
    afterOptions,
    defaultAfter,
    initialAfter = null,
    autofocus,
    stacked = false,
    onsubmit,
    oncancel,
  }: Props = $props();

  const t = $derived(session.t);

  // Take the initial values once; afterwards the inputs own the content.
  // svelte-ignore state_referenced_locally
  let title = $state(initial?.title ?? "");
  // svelte-ignore state_referenced_locally
  let difficulty: Difficulty = $state(initial?.difficulty ?? "normal");
  // svelte-ignore state_referenced_locally
  let attribute: Attribute = $state(initial?.attribute ?? DEFAULT_QUEST_ATTRIBUTE);

  // svelte-ignore state_referenced_locally
  const dueStart = parseDateTime(initial?.due);
  // svelte-ignore state_referenced_locally
  const scheduledStart = parseDateTime(initial?.scheduled);
  let dueDay = $state(dueStart?.day ?? "");
  let dueTime = $state(dueStart?.time ?? "");
  let scheduledDay = $state(scheduledStart?.day ?? "");
  let scheduledTime = $state(scheduledStart?.time ?? "");
  // svelte-ignore state_referenced_locally
  let showDates = $state(stacked || !!(dueStart || scheduledStart));
  const uid = $props.id();
  let destroyed = false;
  onDestroy(() => (destroyed = true));

  // svelte-ignore state_referenced_locally
  let campaign = $state<string>(fixedCampaign ?? "");
  // svelte-ignore state_referenced_locally
  let after = $state<string>(initial ? (initialAfter ?? "") : ((fixedCampaign && defaultAfter?.(fixedCampaign)) ?? ""));
  const options = $derived(campaign && afterOptions ? afterOptions(campaign) : []);

  /** A different campaign was chosen: recompute the default predecessor. */
  function campaignChanged() {
    after = (campaign && defaultAfter?.(campaign)) ?? "";
  }

  let repeat = $state(false);
  let every = $state(1);
  let unit: RecurrenceUnit = $state("month");
  let anchor: RecurrenceAnchor = $state("calendar");

  /** Date with optional time; empty without date (removes the date). */
  const combine = (day: string, time: string) => (day ? formatDateTime(day, time || null) : "");

  const datesInvalid = $derived(
    dates && !!dueDay && !!scheduledDay && dueBeforeScheduled(combine(dueDay, dueTime), combine(scheduledDay, scheduledTime)),
  );

  async function submit(event: Event) {
    event.preventDefault();
    if (!title.trim() || datesInvalid) return;
    const fields: QuestFields & { repeat?: Repeat; campaign?: string | null; after?: string | null } = { title: title.trim(), difficulty, attribute };
    if (afterOptions) {
      fields.campaign = campaign || null;
      fields.after = campaign ? after || null : null;
    }
    if (dates) {
      fields.due = combine(dueDay, dueTime);
      fields.scheduled = combine(scheduledDay, scheduledTime);
    }
    // Repeating requires a due date (the first occurrence)
    if (repeatable && !campaign && showDates && repeat && dueDay) {
      fields.repeat = { every: Math.min(Math.max(1, Math.trunc(every) || 1), 99), unit, anchor };
    }
    // Read props before awaiting: the page may have removed the form by then.
    const reset = !initial;
    const resetShowDates = stacked;
    const resetCampaign = fixedCampaign ? campaign : "";
    const pickAfter = defaultAfter;
    await onsubmit(fields);
    if (reset && !destroyed) {
      title = "";
      dueDay = dueTime = scheduledDay = scheduledTime = "";
      showDates = resetShowDates;
      repeat = false;
      every = 1;
      campaign = resetCampaign;
      after = (campaign && pickAfter?.(campaign)) ?? "";
    }
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === "Escape" && oncancel) oncancel();
  }

  const dueLabel = $derived(t("quest.dueLabel"));
  const scheduledLabel = $derived(t("quest.scheduledLabel"));
</script>

{#if stacked}
  <!-- novalidate: otherwise the Linux WebView keeps a cleared date field "invalid" and blocks
       saving. submit() validates instead. -->
  <form class="form-grid" novalidate onsubmit={submit}>
    <label class="form-label" for="{uid}-title">{t("quest.titleLabel")}</label>
    <div class="control">
      <!-- svelte-ignore a11y_autofocus -->
      <input
        id="{uid}-title"
        placeholder={placeholder ?? t("quest.newPlaceholder")}
        autofocus={autofocus ?? !!initial}
        onkeydown={keydown}
        bind:value={title}
      />
    </div>
    {#if !titleOnly}
      <label class="form-label" for="{uid}-difficulty">{t("quest.difficultyLabel")}</label>
      <div class="control">
        <EnumSelect id="{uid}-difficulty" options={DIFFICULTIES} prefix="difficulty" onkeydown={keydown} bind:value={difficulty} />
      </div>
      <label class="form-label" for="{uid}-attribute">{t("quest.attributeLabel")}</label>
      <div class="control">
        <EnumSelect id="{uid}-attribute" options={ATTRIBUTES} prefix="attribute" onkeydown={keydown} bind:value={attribute} />
      </div>
    {/if}
    {#if campaignChoices && campaignChoices.length > 0}
      <label class="form-label" for="{uid}-campaign">{t("campaign.label")}</label>
      <div class="control">
        <select id="{uid}-campaign" onkeydown={keydown} bind:value={campaign} onchange={campaignChanged}>
          <option value="">{t("campaign.none")}</option>
          {#each campaignChoices as c (c.id)}
            <option value={c.id}>{c.title}</option>
          {/each}
        </select>
      </div>
    {/if}
    {#if campaign && afterOptions}
      <label class="form-label" for="{uid}-after">{t("campaign.afterLabel")}</label>
      <div class="control">
        <AfterSelect id="{uid}-after" {options} onkeydown={keydown} bind:value={after} />
      </div>
    {/if}
    {#if dates}
      <label class="form-label" for="{uid}-due">{dueLabel}</label>
      <div class="control">
        <DateTimeInput id="{uid}-due" field={dueLabel} onkeydown={keydown} bind:day={dueDay} bind:time={dueTime} />
      </div>
      <label class="form-label" for="{uid}-scheduled">{scheduledLabel}</label>
      <div class="control">
        <DateTimeInput
          id="{uid}-scheduled"
          field={scheduledLabel}
          onkeydown={keydown}
          bind:day={scheduledDay}
          bind:time={scheduledTime}
        />
      </div>
      {#if datesInvalid}
        <p class="form-hint error" role="alert">{t("quest.dueBeforeScheduled")}</p>
      {/if}
      {#if repeatable && !campaign}
        <label class="form-label" for="{uid}-repeat">{t("recurring.repeat")}</label>
        <div class="control">
          <input id="{uid}-repeat" type="checkbox" disabled={!dueDay} bind:checked={repeat} />
        </div>
        {#if !dueDay}
          <p class="form-hint">{t("recurring.needsDue")}</p>
        {:else if repeat}
          <label class="form-label" for="{uid}-every">{t("recurring.rhythmLabel")}</label>
          <div class="control">
            <input
              id="{uid}-every"
              class="narrow"
              type="number"
              min="1"
              max="99"
              inputmode="numeric"
              aria-label={t("recurring.everyLabel")}
              bind:value={every}
            />
            <EnumSelect
              options={RECURRENCE_UNITS}
              prefix="recurring.unit"
              params={{ n: every }}
              aria-label={t("recurring.unitLabel")}
              bind:value={unit}
            />
          </div>
          <label class="form-label" for="{uid}-anchor">{t("recurring.anchorLabel")}</label>
          <div class="control">
            <select id="{uid}-anchor" bind:value={anchor}>
              <option value="calendar">{t("recurring.anchor.calendar")}</option>
              <option value="completion">{t("recurring.anchor.completion")}</option>
            </select>
          </div>
        {/if}
      {/if}
    {/if}
    <div class="form-actions">
      <button class="icon ok" type="submit" aria-label={submitLabel} title={submitLabel}><Icon name="check" /></button>
      {#if oncancel}
        <button class="icon cancel" type="button" aria-label={t("quest.cancel")} title={t("quest.cancel")} onclick={oncancel}>
          <Icon name="close" />
        </button>
      {/if}
    </div>
  </form>
{:else}
<form class={["quest-form", { editing: !!oncancel }]} novalidate onsubmit={submit}>
  <div class="top">
    <!-- svelte-ignore a11y_autofocus -->
    <input
      class="title"
      placeholder={placeholder ?? t("quest.newPlaceholder")}
      aria-label={t("quest.titleLabel")}
      autofocus={autofocus ?? !!initial}
      onkeydown={keydown}
      bind:value={title}
    />
    {#if dates}
      <button
        class={["icon", "cal", { active: showDates }]}
        type="button"
        aria-expanded={showDates}
        aria-label={t("quest.datesToggle")}
        title={t("quest.datesToggle")}
        onclick={() => (showDates = !showDates)}
      >
        <Icon name="calendar" />
      </button>
    {/if}
    <button class="icon ok" type="submit" aria-label={submitLabel} title={submitLabel}><Icon name="check" /></button>
    {#if oncancel}
      <button class="icon cancel" type="button" aria-label={t("quest.cancel")} title={t("quest.cancel")} onclick={oncancel}>
        <Icon name="close" />
      </button>
    {/if}
  </div>
  {#if !titleOnly}
    <div class="selects">
      <EnumSelect
        class="difficulty"
        options={DIFFICULTIES}
        prefix="difficulty"
        aria-label={t("quest.difficultyLabel")}
        onkeydown={keydown}
        bind:value={difficulty}
      />
      <EnumSelect
        class="attribute"
        options={ATTRIBUTES}
        prefix="attribute"
        aria-label={t("quest.attributeLabel")}
        onkeydown={keydown}
        bind:value={attribute}
      />
    </div>
  {/if}
  {#if campaignChoices && campaignChoices.length > 0}
    <label class="after">
      <span class="label">{t("campaign.label")}</span>
      <select onkeydown={keydown} bind:value={campaign} onchange={campaignChanged}>
        <option value="">{t("campaign.none")}</option>
        {#each campaignChoices as c (c.id)}
          <option value={c.id}>{c.title}</option>
        {/each}
      </select>
    </label>
  {/if}
  {#if campaign && afterOptions}
    <label class="after">
      <span class="label">{t("campaign.afterLabel")}</span>
      <AfterSelect {options} onkeydown={keydown} bind:value={after} />
    </label>
  {/if}
  {#if dates && showDates}
    <div class="dates">
      <span class="label">{dueLabel}</span>
      <DateTimeInput field={dueLabel} onkeydown={keydown} bind:day={dueDay} bind:time={dueTime} />
      <span class="label">{scheduledLabel}</span>
      <DateTimeInput field={scheduledLabel} onkeydown={keydown} bind:day={scheduledDay} bind:time={scheduledTime} />
      {#if datesInvalid}
        <p class="error date-error" role="alert">{t("quest.dueBeforeScheduled")}</p>
      {/if}
      {#if repeatable && !campaign}
        <label class="label repeat-toggle">
          <input type="checkbox" disabled={!dueDay} bind:checked={repeat} />
          {t("recurring.repeat")}
        </label>
        {#if repeat && dueDay}
          <div class="repeat">
            <input
              class="every"
              type="number"
              min="1"
              max="99"
              inputmode="numeric"
              aria-label={t("recurring.everyLabel")}
              bind:value={every}
            />
            <EnumSelect
              options={RECURRENCE_UNITS}
              prefix="recurring.unit"
              params={{ n: every }}
              aria-label={t("recurring.unitLabel")}
              bind:value={unit}
            />
            <select aria-label={t("recurring.anchorLabel")} bind:value={anchor}>
              <option value="calendar">{t("recurring.anchor.calendar")}</option>
              <option value="completion">{t("recurring.anchor.completion")}</option>
            </select>
          </div>
        {:else if !dueDay}
          <span class="hint needs-due">{t("recurring.needsDue")}</span>
        {/if}
      {/if}
    </div>
  {/if}
</form>
{/if}

<style>
  .quest-form {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin: 1rem 0;
    width: 100%;
  }

  .quest-form.editing {
    margin: 0.25rem 0;
  }

  .top,
  .selects {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .title {
    flex: 1;
    min-width: 0;
  }

  .selects :global(select) {
    flex: 1;
    min-width: 0;
  }

  .after {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .after :global(select) {
    flex: 1;
    min-width: 0;
  }

  /* Dates: label, date, time per row */
  .dates {
    display: grid;
    grid-template-columns: auto 1fr auto auto;
    align-items: center;
    gap: 0.5rem;
  }

  .label {
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .repeat-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }

  /* Recurrence and date error: span date and time */
  .repeat,
  .needs-due,
  .date-error {
    grid-column: 2 / -1;
  }

  .date-error {
    margin: 0;
    font-size: 0.9rem;
  }

  .repeat {
    display: flex;
    gap: 0.5rem;
    min-width: 0;
  }

  .repeat .every {
    width: 4.5em;
    flex: none;
  }

  .repeat :global(select) {
    flex: 1;
    min-width: 0;
  }


  .ok {
    color: var(--ok);
  }
  .cancel,
  .cal {
    color: var(--text-muted);
  }

  .cal.active {
    color: var(--link);
    background: var(--divider);
  }

  /* Wide: merge the first and second row */
  @media (min-width: 40rem) {
    .quest-form {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
    }

    .top,
    .selects {
      display: contents;
    }

    .title {
      order: 1;
    }

    .quest-form :global(.difficulty) {
      order: 2;
      flex: 0 1 auto;
    }

    .quest-form :global(.attribute) {
      order: 3;
      flex: 0 1 auto;
    }

    .cal {
      order: 4;
    }

    .ok {
      order: 5;
    }

    .cancel {
      order: 6;
    }

    .after {
      order: 7;
      flex-basis: 100%;
    }

    .dates {
      order: 8;
      flex-basis: 100%;
    }
  }
</style>
