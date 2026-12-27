<script lang="ts">
  import { session } from "../app/session.svelte";
  import { syncErrorText } from "../sync/errorText";

  const t = $derived(session.t);
  const sync = $derived(session.sync);
</script>

{#if sync}
  <p class="hint" role="status">
    {#if sync.error}
      <span class="error">{t("sync.status.error", { message: syncErrorText(sync.error, t) })}</span>
    {:else if !sync.configured}
      {t("sync.status.off")}
    {:else if sync.running}
      {t("sync.status.running")}
    {:else if sync.lastSync}
      {t("sync.status.last", { time: sync.lastSync })}
    {:else}
      {t("sync.status.never")}
    {/if}
  </p>
{/if}
