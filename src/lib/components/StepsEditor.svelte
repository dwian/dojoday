<script lang="ts" module>
  /** Items without `id` are new */
  export interface EditableStep {
    id?: string;
    title: string;
  }
</script>

<script lang="ts">
  // Edits the checklist of a ritual in RitualForm: rename, remove, add. Unordered.
  import { session } from "../app/session.svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    steps: EditableStep[];
  }
  let { steps = $bindable() }: Props = $props();

  const t = $derived(session.t);
  let draft = $state("");

  function add() {
    const title = draft.trim();
    if (!title) return;
    steps = [...steps, { title }];
    draft = "";
  }

  function keydown(event: KeyboardEvent) {
    // Enter adds an item instead of submitting the whole form
    if (event.key === "Enter") {
      event.preventDefault();
      add();
    }
  }
</script>

<div class="steps">
  {#each steps as step, i (step.id ?? `neu-${i}`)}
    <div class="step">
      <input aria-label={t("ritual.stepLabel")} bind:value={step.title} />
      <button
        type="button"
        class="icon remove"
        aria-label={t("ritual.stepRemove")}
        title={t("ritual.stepRemove")}
        onclick={() => (steps = steps.filter((_, j) => j !== i))}
      >
        <Icon name="close" />
      </button>
    </div>
  {/each}
  <div class="step">
    <input placeholder={t("ritual.stepPlaceholder")} aria-label={t("ritual.stepPlaceholder")} onkeydown={keydown} bind:value={draft} />
    <button type="button" class="icon add" aria-label={t("ritual.stepAdd")} title={t("ritual.stepAdd")} disabled={!draft.trim()} onclick={add}>
      <Icon name="plus" />
    </button>
  </div>
</div>

<style>
  .steps {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    width: 100%;
    min-width: 0;
  }

  .step {
    display: flex;
    gap: 0.4rem;
    align-items: center;
  }

  .step input {
    flex: 1;
    min-width: 0;
  }

  .remove {
    color: var(--text-muted);
  }

  .add {
    color: var(--icon);
  }
</style>
