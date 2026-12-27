<script lang="ts">
  // Shows the recovery key of a newly created sync until the user confirms having noted it.
  import { session } from "../app/session.svelte";

  const t = $derived(session.t);
  let confirmed = $state(false);

  async function done() {
    await session.confirmRecoveryKey();
    confirmed = false;
  }
</script>

{#if session.pendingRecoveryKey}
  <div class="card">
    <h3>{t("sync.recovery.heading")}</h3>
    <p>{t("sync.recovery.text")}</p>
    <p class="key">{session.pendingRecoveryKey}</p>
    <label class="choice">
      <input type="checkbox" bind:checked={confirmed} />
      {t("sync.recovery.confirm")}
    </label>
    <div class="row">
      <button disabled={!confirmed} onclick={done}>{t("sync.recovery.done")}</button>
    </div>
  </div>
{/if}

<style>
  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  .key {
    font-family: ui-monospace, "DejaVu Sans Mono", monospace;
    font-size: 1.05rem;
    letter-spacing: 0.05em;
    word-break: break-all;
    user-select: all;
  }

  h3 {
    margin-top: 0;
  }
</style>
