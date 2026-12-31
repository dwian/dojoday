<script lang="ts" module>
  import type { Frequency as F, RitualFields as RF } from "../domain/events";
  import type { EditableStep as ES } from "./StepsEditor.svelte";
  export type NewRitual = RF & { frequency: F; times: number; steps: ES[] };
</script>

<script lang="ts">
  // Form for new and edited rituals, used inline in the ritual list and on the "new ritual" page.
  // Narrow: title and buttons, then difficulty and attribute, then frequency and target
  // (new rituals only). Wide: two rows.
  import { session } from "../app/session.svelte";
  import {
    ATTRIBUTES,
    DEFAULT_RITUAL_ATTRIBUTE,
    DIFFICULTIES,
    FREQUENCIES,
    TIMES_OPTIONS,
    type Attribute,
    type Difficulty,
    type Frequency,
    type RitualFields,
    type RitualStep,
  } from "../domain/events";
  import StepsEditor, { type EditableStep } from "./StepsEditor.svelte";
  import EnumSelect from "./EnumSelect.svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    /** Initial values when editing; frequency and target are hidden then. */
    initial?: RitualFields;
    /** Checklist items when editing */
    initialSteps?: readonly RitualStep[];
    submitLabel: string;
    onsubmit: (fields: NewRitual) => void | Promise<void>;
    oncancel?: () => void;
    /** Focus the title field on open; default: when editing. */
    autofocus?: boolean;
    /** Own page: labels on the left, fields stacked on the right. */
    stacked?: boolean;
  }

  let { initial, initialSteps = [], submitLabel, onsubmit, oncancel, autofocus, stacked = false }: Props = $props();
  const uid = $props.id();

  const t = $derived(session.t);
  const editing = $derived(!!initial);

  // svelte-ignore state_referenced_locally
  let title = $state(initial?.title ?? "");
  // svelte-ignore state_referenced_locally
  let difficulty: Difficulty = $state(initial?.difficulty ?? "normal");
  // svelte-ignore state_referenced_locally
  let attribute: Attribute = $state(initial?.attribute ?? DEFAULT_RITUAL_ATTRIBUTE);
  // svelte-ignore state_referenced_locally
  let steps = $state<EditableStep[]>(initialSteps.map((s) => ({ id: s.id, title: s.title })));
  let frequency: Frequency = $state("daily");
  let times = $state(1);
  const timesOptions = $derived(TIMES_OPTIONS[frequency]);

  /** A new frequency starts with target 1. */
  function setFrequency(v: Frequency) {
    frequency = v;
    times = 1;
  }


  async function submit(event: Event) {
    event.preventDefault();
    if (!title.trim()) return;
    // Read props before awaiting: the page may have removed the form by then.
    const reset = !initial;
    await onsubmit({ title: title.trim(), difficulty, attribute, frequency, times, steps: steps.filter((s) => s.title.trim()) });
    if (reset) {
      title = "";
      times = 1;
      steps = [];
    }
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === "Escape" && oncancel) oncancel();
  }
</script>

{#if stacked}
  <form class="form-grid" onsubmit={submit}>
    <label class="form-label" for="{uid}-title">{t("quest.titleLabel")}</label>
    <div class="control">
      <!-- svelte-ignore a11y_autofocus -->
      <input
        id="{uid}-title"
        placeholder={t("ritual.placeholder")}
        autofocus={autofocus ?? editing}
        onkeydown={keydown}
        bind:value={title}
      />
    </div>
    <label class="form-label" for="{uid}-difficulty">{t("quest.difficultyLabel")}</label>
    <div class="control">
      <EnumSelect id="{uid}-difficulty" options={DIFFICULTIES} prefix="difficulty" onkeydown={keydown} bind:value={difficulty} />
    </div>
    <label class="form-label" for="{uid}-attribute">{t("quest.attributeLabel")}</label>
    <div class="control">
      <EnumSelect id="{uid}-attribute" options={ATTRIBUTES} prefix="attribute" onkeydown={keydown} bind:value={attribute} />
    </div>
    {#if !editing}
      <label class="form-label" for="{uid}-frequency">{t("ritual.frequencyLabel")}</label>
      <div class="control">
        <EnumSelect id="{uid}-frequency" options={FREQUENCIES} prefix="frequency" onkeydown={keydown} bind:value={() => frequency, setFrequency} />
      </div>
      <label class="form-label" for="{uid}-times">{t("ritual.timesLabel", { frequency })}</label>
      <div class="control">
        <select id="{uid}-times" onkeydown={keydown} bind:value={times}>
          {#each timesOptions as n (n)}
            <option value={n}>{t("ritual.timesOption", { frequency, times: n })}</option>
          {/each}
        </select>
      </div>
    {/if}
    <span class="form-label steps-label">{t("ritual.stepsLabel")}</span>
    <div class="control">
      <StepsEditor bind:steps />
    </div>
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
<form class={["ritual-form", { "with-cancel": !!oncancel, editing }]} onsubmit={submit}>
  <!-- svelte-ignore a11y_autofocus -->
  <input
    class="title"
    placeholder={t("ritual.placeholder")}
    aria-label={t("quest.titleLabel")}
    autofocus={autofocus ?? editing}
    onkeydown={keydown}
    bind:value={title}
  />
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
  {#if !editing}
    <EnumSelect class="frequency" options={FREQUENCIES} prefix="frequency" aria-label={t("ritual.frequencyLabel")} bind:value={() => frequency, setFrequency} />
    <select class="times" aria-label={t("ritual.timesLabel", { frequency })} bind:value={times}>
      {#each timesOptions as n (n)}
        <option value={n}>{t("ritual.timesOption", { frequency, times: n })}</option>
      {/each}
    </select>
  {/if}
  <button class="icon ok" type="submit" aria-label={submitLabel} title={submitLabel}><Icon name="check" /></button>
  {#if oncancel}
    <button class="icon cancel" type="button" aria-label={t("quest.cancel")} title={t("quest.cancel")} onclick={oncancel}>
      <Icon name="close" />
    </button>
  {/if}
  <div class="steps-row">
    <span class="steps-caption">{t("ritual.stepsLabel")}</span>
    <StepsEditor bind:steps />
  </div>
</form>
{/if}

<style>
  .ritual-form {
    display: grid;
    grid-template-columns: 1fr 1fr auto;
    grid-template-areas:
      "title title ok"
      "difficulty attribute attribute"
      "frequency times times";
    gap: 0.5rem;
    margin: 1rem 0;
    width: 100%;
  }

  .ritual-form.with-cancel {
    grid-template-columns: 1fr 1fr auto auto;
    grid-template-areas:
      "title title ok cancel"
      "difficulty attribute attribute attribute";
    margin: 0.25rem 0;
  }

  .title {
    grid-area: title;
    min-width: 0;
  }

  .ritual-form :global(.difficulty) {
    grid-area: difficulty;
    min-width: 0;
  }

  .ritual-form :global(.attribute) {
    grid-area: attribute;
    min-width: 0;
  }

  .ritual-form :global(.frequency) {
    grid-area: frequency;
    min-width: 0;
  }

  .times {
    grid-area: times;
    min-width: 0;
  }

  .steps-row {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .steps-caption {
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  /* Align the label to the top because the list can span several lines */
  .steps-label {
    align-self: start;
    padding-top: 0.5em;
  }

  .ok {
    grid-area: ok;
    color: var(--ok);
  }

  .cancel {
    grid-area: cancel;
    color: var(--text-muted);
  }


  @media (min-width: 40rem) {
    .ritual-form {
      grid-template-columns: 1fr auto auto auto;
      grid-template-areas:
        "title title title ok"
        "difficulty attribute frequency times";
    }

    .ritual-form.with-cancel {
      grid-template-columns: 1fr auto auto auto auto;
      grid-template-areas: "title difficulty attribute ok cancel";
    }
  }

</style>
