<script lang="ts">
  // Set up a new sync or join an existing one. Used by the settings page and the setup assistant.
  import { session } from "../app/session.svelte";
  import { toSyncError } from "../app/syncController.svelte";
  import { syncErrorText } from "../sync/errorText";
  import { MIN_SYNC_PASSWORD, join, requestLocalNetwork, setupNew } from "../sync/setup";

  interface Props {
    /** Fixes the mode and hides the choice */
    fixedMode?: "new" | "join";
    /** Prefills the WebDAV access, e.g. from the backup target in the assistant */
    initial?: { url: string; user: string; webdavPassword: string };
    ondone?: () => void;
  }

  let { fixedMode, initial, ondone }: Props = $props();

  const t = $derived(session.t);

  // svelte-ignore state_referenced_locally
  let mode = $state<"new" | "join">(fixedMode ?? "new");
  // svelte-ignore state_referenced_locally
  let url = $state(initial?.url ?? "");
  // svelte-ignore state_referenced_locally
  let user = $state(initial?.user ?? "");
  // svelte-ignore state_referenced_locally
  let webdavPassword = $state(initial?.webdavPassword ?? "");
  let syncPassword = $state("");
  let syncPassword2 = $state("");
  let useRecovery = $state(false);
  let recoveryInput = $state("");
  let busy = $state(false);
  let error = $state("");

  function validate(): string {
    const secret = mode === "join" && useRecovery ? recoveryInput : syncPassword;
    if (!url.trim() || !user.trim() || !webdavPassword || !secret.trim()) return t("sync.validation.missing");
    if (mode === "new") {
      if (syncPassword.length < MIN_SYNC_PASSWORD) return t("sync.validation.tooShort", { min: MIN_SYNC_PASSWORD });
      if (syncPassword !== syncPassword2) return t("sync.validation.mismatch");
    }
    return "";
  }

  /** Do not keep passwords in the UI longer than necessary. */
  function clearSecrets() {
    webdavPassword = syncPassword = syncPassword2 = recoveryInput = "";
  }

  async function submit(event: Event) {
    event.preventDefault();
    error = validate();
    if (error) return;
    busy = true;
    const access = { url: url.trim(), user: user.trim(), webdavPassword };
    // Android 17+: without this permission servers in the local network are unreachable.
    // If denied, setup continues; public servers work anyway.
    const localNetwork = await requestLocalNetwork();
    try {
      if (mode === "new") {
        session.pendingRecoveryKey = await setupNew(access, syncPassword);
      } else {
        await join(access, useRecovery ? recoveryInput : syncPassword, useRecovery);
      }
      clearSecrets();
      // New server or new connection: upload all local events again.
      await session.resetSync();
      ondone?.();
    } catch (e) {
      const err = toSyncError(e);
      error = err.code === "WEBDAV_NETWORK" && !localNetwork ? t("sync.localNetworkDenied") : syncErrorText(err, t);
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit} autocomplete="off">
  {#if !fixedMode}
    <fieldset class="modes">
      <label class="choice"><input type="radio" bind:group={mode} value="new" /> {t("sync.mode.new")}</label>
      <label class="choice"><input type="radio" bind:group={mode} value="join" /> {t("sync.mode.join")}</label>
    </fieldset>
  {/if}

  <label class="field">
    {t("sync.field.url")}
    <input type="url" inputmode="url" autocapitalize="none" spellcheck="false" bind:value={url} />
    <span class="hint">{t("sync.field.urlHint")}</span>
  </label>
  <label class="field">
    {t("sync.field.user")}
    <input autocapitalize="none" autocomplete="off" spellcheck="false" bind:value={user} />
  </label>
  <label class="field">
    {t("sync.field.webdavPassword")}
    <input type="password" autocomplete="off" bind:value={webdavPassword} />
    <span class="hint">{t("sync.field.webdavPasswordHint")}</span>
  </label>

  {#if mode === "join"}
    <label class="choice"><input type="checkbox" bind:checked={useRecovery} /> {t("sync.field.useRecovery")}</label>
  {/if}

  {#if mode === "join" && useRecovery}
    <label class="field">
      {t("sync.field.recoveryKey")}
      <input class="key" autocapitalize="characters" autocomplete="off" spellcheck="false" bind:value={recoveryInput} />
    </label>
  {:else}
    <label class="field">
      {t("sync.field.syncPassword")}
      <input type="password" autocomplete="new-password" bind:value={syncPassword} />
      {#if mode === "new"}
        <span class="hint">{t("sync.field.syncPasswordHint", { min: MIN_SYNC_PASSWORD })}</span>
      {/if}
    </label>
    {#if mode === "new"}
      <label class="field">
        {t("sync.field.syncPasswordRepeat")}
        <input type="password" autocomplete="new-password" bind:value={syncPassword2} />
      </label>
    {/if}
  {/if}

  <div class="row">
    <button type="submit" disabled={busy}>
      {busy ? t("sync.working") : mode === "new" ? t("sync.submit.new") : t("sync.submit.join")}
    </button>
  </div>
</form>

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-right: 1rem;
  }

  .modes {
    border: none;
    padding: 0;
    margin: 0 0 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 1rem;
  }

  .key {
    font-family: ui-monospace, "DejaVu Sans Mono", monospace;
    font-size: 1.05rem;
    letter-spacing: 0.05em;
  }
</style>
