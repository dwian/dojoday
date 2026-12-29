<script lang="ts">
  // Due and scheduled date in an info line, each after " · ". Overdue dates are marked by color
  // and by a warning sign, so the state does not depend on color alone; screen readers hear
  // "überfällig".
  import { session } from "../app/session.svelte";
  import type { DatePart } from "../i18n/when";
  import Icon from "./Icon.svelte";

  let { parts }: { parts: DatePart[] } = $props();

  const t = $derived(session.t);
</script>

{#each parts as part, i (i)}
  {" · "}<span class={{ overdue: part.overdue }}
    >{#if part.overdue}<Icon name="alert" />{/if}{part.text}{#if part.overdue}<span class="visually-hidden">{t("quest.overdue")}</span>{/if}</span
  >
{/each}

<style>
  .overdue {
    color: var(--danger);
    font-weight: 600;
  }

  .overdue :global(svg) {
    vertical-align: -0.15em;
    margin-right: 0.15rem;
  }
</style>
