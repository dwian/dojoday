<script lang="ts">
  // Date with optional time and a clear button, used by QuestForm. Renders three elements without
  // a wrapper so they fit into the grid of the surrounding form.
  import { session } from "../app/session.svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    day: string;
    time: string;
    /** Name of the date, e.g. "Due" */
    field: string;
    /** If set, a <label for> names the date field; otherwise an aria-label does. */
    id?: string;
    onkeydown?: (event: KeyboardEvent) => void;
  }

  let { day = $bindable(), time = $bindable(), field, id, onkeydown }: Props = $props();
  const t = $derived(session.t);
</script>

<input {id} type="date" aria-label={id ? undefined : t("quest.dateLabel", { field })} {onkeydown} bind:value={day} />
<input
  type="time"
  aria-label={t("quest.timeLabel", { field })}
  title={t("quest.timeOptional")}
  disabled={!day}
  {onkeydown}
  bind:value={time}
/>
<button
  type="button"
  class="icon clear"
  aria-label={t("quest.clearDate", { field })}
  title={t("quest.clearDate", { field })}
  style:visibility={day ? "visible" : "hidden"}
  onclick={() => (day = time = "")}
>
  <Icon name="close" />
</button>

<style>
  input {
    min-width: 0;
  }

  .clear {
    color: var(--text-muted);
  }
</style>
