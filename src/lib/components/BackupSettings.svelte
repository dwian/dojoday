<script lang="ts">
  // Backup section of the settings page: target, password, cycle, manual backup, export, restore.
  import { session } from "../app/session.svelte";
  import { toBackupError } from "../app/backupController.svelte";
  import { backupErrorText } from "../backup/errorText";
  import type { BackupCycle } from "../backup/rotation";
  import BackupTargetForm from "./BackupTargetForm.svelte";
  import BackupPasswordForm from "./BackupPasswordForm.svelte";
  import BackupRestore from "./BackupRestore.svelte";

  const t = $derived(session.t);
  const backup = $derived(session.backup);

  let editing = $state<"target" | "password" | null>(null);
  let confirmDisable = $state(false);
  let showRestore = $state(false);
  let message = $state("");
  let error = $state("");

  const CYCLES: readonly BackupCycle[] = ["daily", "weekly"];

  async function run(action: () => Promise<string>) {
    message = error = "";
    try {
      message = await action();
    } catch (e) {
      error = backupErrorText(toBackupError(e), t);
    }
  }

  const backupNow = () => run(async () => ((await backup!.backupNow()) ? t("backup.done") : ""));
  const exportFile = () => run(async () => ((await backup!.exportFile(t("backup.fileType"))) ? t("backup.exported") : ""));
  const disable = () =>
    run(async () => {
      confirmDisable = false;
      await backup!.disable();
      return "";
    });
</script>

{#if backup}
  <p class="hint">{t("backup.intro")}</p>

  {#if editing === "target"}
    <BackupTargetForm ondone={() => (editing = backup.hasPassword ? null : "password")} oncancel={() => (editing = null)} />
  {:else if editing === "password" || (backup.kind && !backup.hasPassword)}
    <BackupPasswordForm ondone={() => (editing = null)} oncancel={backup.hasPassword ? () => (editing = null) : undefined} />
  {:else if !backup.kind}
    <p>{t("backup.notConfigured")}</p>
    <div class="row">
      <button onclick={() => (editing = "target")}>{t("backup.setUpLink")}</button>
    </div>
  {:else}
    <p>{t(backup.kind === "webdav" ? "backup.target.webdav" : "backup.target.folder", { location: backup.location ?? "" })}</p>
    <p class="hint">
      {backup.last ? t("backup.last", { time: backup.last.getTime() }) : t("backup.never")}
    </p>
    {#if backup.error}
      <p class="error" role="alert">{backupErrorText(backup.error, t)}</p>
    {/if}

    <label class="choice">
      <input type="checkbox" checked={backup.auto} onchange={(e) => backup.setAuto(e.currentTarget.checked)} />
      {t("backup.auto")}
    </label>
    {#if backup.auto}
      <div class="row" role="radiogroup" aria-label={t("backup.cycleLabel")}>
        <span>{t("backup.cycleLabel")}:</span>
        {#each CYCLES as c (c)}
          <label class="choice">
            <input type="radio" name="backup-cycle" checked={backup.cycle === c} onchange={() => backup.setCycle(c)} />
            {t(`backup.cycle.${c}`)}
          </label>
        {/each}
      </div>
    {/if}

    <div class="row">
      <button disabled={backup.running} onclick={backupNow}>{backup.running ? t("sync.working") : t("backup.now")}</button>
      <button class="secondary" onclick={exportFile}>{t("backup.export")}</button>
    </div>
    <div class="row">
      <button class="secondary" onclick={() => (editing = "target")}>{t("backup.changeTarget")}</button>
      <button class="secondary" onclick={() => (editing = "password")}>{t("backup.changePassword")}</button>
      {#if !confirmDisable}
        <button class="secondary" onclick={() => (confirmDisable = true)}>{t("backup.disable")}</button>
      {/if}
    </div>
    {#if confirmDisable}
      <div class="card">
        <p>{t("backup.disableConfirm")}</p>
        <div class="row">
          <button onclick={disable}>{t("backup.disableYes")}</button>
          <button class="secondary" onclick={() => (confirmDisable = false)}>{t("sync.cancel")}</button>
        </div>
      </div>
    {/if}
  {/if}

  {#if message}
    <p role="status">{message}</p>
  {/if}
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}

  <h3>{t("backup.restore.heading")}</h3>
  {#if showRestore}
    <BackupRestore />
  {:else}
    <button class="secondary" onclick={() => (showRestore = true)}>{t("backup.restore.start")} …</button>
  {/if}
{/if}

<style>
  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
</style>
