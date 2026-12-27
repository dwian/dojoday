<script lang="ts">
  // Set the backup password, separate from the sync password. Used by BackupSettings and the
  // setup assistant.
  import { session } from "../app/session.svelte";
  import { toBackupError } from "../app/backupController.svelte";
  import { backupErrorText } from "../backup/errorText";
  import { MIN_SYNC_PASSWORD } from "../sync/setup";

  interface Props {
    ondone: () => void;
    oncancel?: () => void;
  }

  let { ondone, oncancel }: Props = $props();

  const t = $derived(session.t);

  let password = $state("");
  let repeat = $state("");
  let busy = $state(false);
  let error = $state("");

  async function save(event: Event) {
    event.preventDefault();
    error = "";
    if (password.length < MIN_SYNC_PASSWORD) {
      error = t("sync.validation.tooShort", { min: MIN_SYNC_PASSWORD });
      return;
    }
    if (password !== repeat) {
      error = t("sync.validation.mismatch");
      return;
    }
    busy = true;
    try {
      await session.backup!.setPassword(password);
      password = repeat = "";
      ondone();
    } catch (e) {
      error = backupErrorText(toBackupError(e), t);
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={save} autocomplete="off">
  <label class="field">
    {t("backup.password")}
    <input type="password" autocomplete="new-password" bind:value={password} />
    <span class="hint">{t("backup.passwordHint", { min: MIN_SYNC_PASSWORD })}</span>
  </label>
  <label class="field">
    {t("backup.passwordRepeat")}
    <input type="password" autocomplete="new-password" bind:value={repeat} />
  </label>
  <p class="hint">{t("backup.passwordManager")}</p>
  <div class="row">
    <button type="submit" disabled={busy}>{busy ? t("sync.working") : t("backup.savePassword")}</button>
    {#if oncancel}<button type="button" class="secondary" onclick={oncancel}>{t("sync.cancel")}</button>{/if}
  </div>
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
</form>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 1rem;
  }
</style>
