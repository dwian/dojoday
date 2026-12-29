<script lang="ts">
  // Changes the sync password (settings). The current password is checked against the key file
  // on the server; other devices keep working, the new password is needed for further devices.
  import { session } from "../app/session.svelte";
  import { toSyncError } from "../app/syncController.svelte";
  import { syncErrorText } from "../sync/errorText";
  import { MIN_SYNC_PASSWORD, changePassword } from "../sync/setup";

  let { onclose }: { onclose: () => void } = $props();

  const t = $derived(session.t);
  let current = $state("");
  let next = $state("");
  let next2 = $state("");
  let busy = $state(false);
  let error = $state("");
  let done = $state(false);

  function validate(): string {
    if (!current || !next) return t("sync.validation.missing");
    if (next.length < MIN_SYNC_PASSWORD) return t("sync.validation.tooShort", { min: MIN_SYNC_PASSWORD });
    if (next !== next2) return t("sync.validation.mismatch");
    return "";
  }

  async function submit(event: Event) {
    event.preventDefault();
    error = validate();
    if (error) return;
    busy = true;
    try {
      await changePassword(current, next);
      done = true;
    } catch (e) {
      error = syncErrorText(toSyncError(e), t);
    } finally {
      // Do not keep passwords in the UI longer than necessary.
      current = next = next2 = "";
      busy = false;
    }
  }
</script>

<div class="card">
  {#if done}
    <p role="status">{t("sync.password.done")}</p>
    <div class="row"><button onclick={onclose}>{t("sync.recovery.done")}</button></div>
  {:else}
    <form onsubmit={submit} novalidate>
      <p class="hint">{t("sync.password.intro")}</p>
      <label class="field">
        {t("sync.password.current")}
        <input type="password" autocomplete="current-password" bind:value={current} />
      </label>
      <label class="field">
        {t("sync.password.new")}
        <input type="password" autocomplete="new-password" bind:value={next} />
        <span class="hint">{t("sync.field.syncPasswordHint", { min: MIN_SYNC_PASSWORD })}</span>
      </label>
      <label class="field">
        {t("sync.field.syncPasswordRepeat")}
        <input type="password" autocomplete="new-password" bind:value={next2} />
      </label>
      {#if error}
        <p class="error" role="alert">{error}</p>
      {/if}
      <div class="row">
        <button type="submit" disabled={busy}>{busy ? t("sync.working") : t("sync.password.submit")}</button>
        <button type="button" class="secondary" disabled={busy} onclick={onclose}>{t("sync.cancel")}</button>
      </div>
    </form>
  {/if}
</div>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 1rem;
  }
</style>
