<script lang="ts">
  // Restore a backup after a data loss: choose it (from the target or a file), open it with the
  // password, then take over its events. Going back in time is the time machine's job.
  import { session } from "../app/session.svelte";
  import { toBackupError } from "../app/backupController.svelte";
  import { backupErrorText } from "../backup/errorText";
  import { backupTimeFromName, type Backup } from "../backup/format";

  interface Props {
    ondone?: () => void;
  }

  let { ondone }: Props = $props();

  const t = $derived(session.t);
  const backup = $derived(session.backup);

  let source = $state<"target" | "file">("file");
  let names = $state<string[]>([]);
  let chosenName = $state("");
  let fileChosen = $state(false);
  let password = $state("");
  let opened = $state.raw<Backup | null>(null);
  let busy = $state(false);
  let error = $state("");
  let done = $state("");

  const canUseTarget = $derived(backup?.kind != null);
  const openedAt = $derived(opened ? new Date(opened.createdAt).getTime() : 0);

  $effect(() => {
    if (canUseTarget) {
      source = "target";
      void loadNames();
    }
  });

  async function run(action: () => Promise<void>) {
    busy = true;
    error = "";
    try {
      await action();
    } catch (e) {
      error = backupErrorText(toBackupError(e), t);
    } finally {
      busy = false;
    }
  }

  function loadNames() {
    return run(async () => {
      names = await backup!.list();
      chosenName = names[0] ?? "";
    });
  }

  function pickFile() {
    return run(async () => {
      fileChosen = await backup!.pickImport(t("backup.fileType"));
    });
  }

  function open() {
    return run(async () => {
      opened =
        source === "target"
          ? await backup!.read(chosenName, password || undefined)
          : await backup!.openImport(password);
      password = "";
    });
  }

  function restore() {
    const b = opened;
    if (!b) return;
    return run(async () => {
      const count = await backup!.restore(b);
      done = t("backup.restore.done", { time: new Date(b.createdAt).getTime(), count });
      opened = null;
      ondone?.();
    });
  }

  const nameTime = (name: string) => backupTimeFromName(name)?.getTime() ?? 0;
</script>

{#if !opened}
  {#if canUseTarget}
    <fieldset class="choices">
      <legend>{t("backup.restore.source")}</legend>
      <label class="choice"><input type="radio" bind:group={source} value="target" /> {t("backup.restore.fromTarget")}</label>
      <label class="choice"><input type="radio" bind:group={source} value="file" /> {t("backup.restore.fromFile")}</label>
    </fieldset>
  {/if}

  {#if source === "target"}
    {#if names.length === 0}
      <p class="hint">{t("backup.restore.noBackups")}</p>
    {:else}
      <select aria-label={t("backup.restore.source")} bind:value={chosenName}>
        {#each names as n (n)}
          <option value={n}>{t("backup.restore.opened", { time: nameTime(n) })}</option>
        {/each}
      </select>
    {/if}
  {:else}
    <div class="row">
      <button class="secondary" disabled={busy} onclick={pickFile}>{t("backup.restore.fromFile")}</button>
      {#if fileChosen}<span class="hint">{t("backup.restore.fileChosen")}</span>{/if}
    </div>
  {/if}

  {#if (source === "target" && chosenName) || (source === "file" && fileChosen)}
    <label class="field">
      {t("backup.password")}
      <input type="password" autocomplete="off" bind:value={password} />
      {#if source === "target" && backup?.hasPassword}
        <span class="hint">{t("backup.restore.passwordOptional")}</span>
      {/if}
    </label>
    <div class="row">
      <button disabled={busy || (source === "file" && !password)} onclick={open}>
        {busy ? t("sync.working") : t("backup.restore.open")}
      </button>
    </div>
  {/if}
{:else}
  <p>{t("backup.restore.opened", { time: openedAt })}</p>
  <p class="hint">{t("backup.restore.lostHint")}</p>
  <div class="row">
    <button disabled={busy} onclick={restore}>
      {busy ? t("sync.working") : t("backup.restore.start")}
    </button>
    <button class="secondary" onclick={() => (opened = null)}>{t("sync.cancel")}</button>
  </div>
{/if}

{#if done}
  <p role="status">{done}</p>
{/if}
{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 1rem 0;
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
