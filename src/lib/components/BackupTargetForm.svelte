<script lang="ts">
  // Choose the backup target: WebDAV or a folder (in a cloud app, on an external medium or on the
  // device), in the order of preference from docs/de/Funktionen/Datensicherung.md. Used by
  // BackupSettings and the setup assistant.
  import { session } from "../app/session.svelte";
  import { toBackupError } from "../app/backupController.svelte";
  import { backupErrorText } from "../backup/errorText";
  import { requestLocalNetwork } from "../sync/setup";

  interface Props {
    /** Receives the WebDAV access, so the assistant can offer it for the sync. */
    ondone: (webdav?: { url: string; user: string; webdavPassword: string }) => void;
    oncancel?: () => void;
  }

  let { ondone, oncancel }: Props = $props();

  const KINDS = ["webdav", "cloudFolder", "external", "device"] as const;

  const t = $derived(session.t);
  const backup = $derived(session.backup);

  let kind = $state<(typeof KINDS)[number]>("webdav");
  let url = $state("");
  let user = $state("");
  let password = $state("");
  let busy = $state(false);
  let error = $state("");

  async function run(action: () => Promise<boolean>, webdav?: { url: string; user: string; webdavPassword: string }) {
    busy = true;
    error = "";
    try {
      if (await action()) ondone(webdav);
    } catch (e) {
      error = backupErrorText(toBackupError(e), t);
    } finally {
      busy = false;
    }
  }

  function saveWebdav(event: Event) {
    event.preventDefault();
    if (!url.trim() || !user.trim() || !password) {
      error = t("sync.validation.missing");
      return;
    }
    const access = { url: url.trim(), user: user.trim(), webdavPassword: password };
    void run(async () => {
      await requestLocalNetwork();
      await backup!.setWebdav(access.url, access.user, access.webdavPassword);
      password = "";
      return true;
    }, access);
  }
</script>

<fieldset class="choices">
  <legend>{t("backup.kindLabel")}</legend>
  {#each KINDS as k (k)}
    <label class="choice"><input type="radio" bind:group={kind} value={k} /> {t(`backup.kind.${k}`)}</label>
  {/each}
</fieldset>

{#if kind === "webdav"}
  <p class="hint">{t("backup.webdavHint")}</p>
  <form onsubmit={saveWebdav} autocomplete="off">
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
      <input type="password" autocomplete="off" bind:value={password} />
      <span class="hint">{t("sync.field.webdavPasswordHint")}</span>
    </label>
    <div class="row">
      <button type="submit" disabled={busy}>{busy ? t("sync.working") : t("backup.saveTarget")}</button>
      {#if oncancel}<button type="button" class="secondary" onclick={oncancel}>{t("sync.cancel")}</button>{/if}
    </div>
  </form>
{:else}
  <p class={kind === "device" ? "notice" : "hint"}>{t(`backup.${kind}Hint`)}</p>
  <div class="row">
    <button disabled={busy} onclick={() => run(() => backup!.chooseFolder())}>{busy ? t("sync.working") : t("backup.chooseFolder")}</button>
    {#if oncancel}<button class="secondary" onclick={oncancel}>{t("sync.cancel")}</button>{/if}
  </div>
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 1rem;
  }

  .choices {
    border: none;
    padding: 0;
    margin: 0 0 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  legend {
    padding: 0;
    margin-bottom: 0.4rem;
  }
</style>
