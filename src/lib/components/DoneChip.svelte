<script lang="ts">
  // Thumbs up with the number of entries completed today; leads to the done list. Hidden at 0.
  import { resolve } from "$app/paths";
  import { session } from "../app/session.svelte";
  import Icon from "./Icon.svelte";

  let { count }: { count: number } = $props();

  const label = $derived(session.t("done.todayLabel", { count }));
</script>

{#if count > 0}
  <a class="chip" href={resolve("/done")} title={label} aria-label={label}><Icon name="thumb" />{count}</a>
{/if}

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    margin-left: 0.6rem;
    color: var(--done-today);
    font-size: 0.95rem;
    font-weight: 600;
    text-decoration: none;
    vertical-align: 0.05em;
  }
</style>
