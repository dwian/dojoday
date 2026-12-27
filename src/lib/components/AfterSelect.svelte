<script lang="ts" module>
  /** Possible predecessor; `external`: quest without campaign (with due date) */
  export interface AfterOption {
    id: string;
    title: string;
    external: boolean;
  }
</script>

<script lang="ts">
  // Predecessor choice for campaign quests in QuestForm. Quests without campaign are listed in
  // their own group. All other props are passed through to the <select>.
  import type { HTMLSelectAttributes } from "svelte/elements";
  import { session } from "../app/session.svelte";

  interface Props extends Omit<HTMLSelectAttributes, "value"> {
    value: string;
    options: AfterOption[];
  }

  let { value = $bindable(), options, ...rest }: Props = $props();
  const t = $derived(session.t);
  const own = $derived(options.filter((o) => !o.external));
  const external = $derived(options.filter((o) => o.external));
</script>

<select bind:value {...rest}>
  <option value="">{t("campaign.afterNone")}</option>
  {#each own as o (o.id)}
    <option value={o.id}>{o.title}</option>
  {/each}
  {#if external.length > 0}
    <optgroup label={t("campaign.afterExternal")}>
      {#each external as o (o.id)}
        <option value={o.id}>{o.title}</option>
      {/each}
    </optgroup>
  {/if}
</select>
