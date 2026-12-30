<script lang="ts">
  // Setup assistant on first start (docs/de/Funktionen/Datensicherung.md, "Einrichtungsassistent").
  // The backup is mandatory on every path; sync, calendar and salutation follow.
  import { resolve } from "$app/paths";
  import { goto } from "$app/navigation";
  import { session } from "../../lib/app/session.svelte";
  import { backupErrorText } from "../../lib/backup/errorText";
  import { SALUTATIONS } from "../../lib/domain/events";
  import type { MessageKey } from "../../lib/i18n/de";
  import BackupTargetForm from "../../lib/components/BackupTargetForm.svelte";
  import BackupPasswordForm from "../../lib/components/BackupPasswordForm.svelte";
  import BackupRestore from "../../lib/components/BackupRestore.svelte";
  import SyncSetupForm from "../../lib/components/SyncSetupForm.svelte";
  import RecoveryKeyCard from "../../lib/components/RecoveryKeyCard.svelte";
  import CalendarSettings from "../../lib/components/CalendarSettings.svelte";

  type Path = "new" | "restore" | "join";
  type Step = "welcome" | "join" | "target" | "password" | "restore" | "sync" | "calendar" | "salutation" | "finish";

  const t = $derived(session.t);
  const backup = $derived(session.backup);

  let path = $state<Path>("new");
  let step = $state<Step>("welcome");
  /** WebDAV access of the backup target, offered for the sync; dropped after that step */
  let webdav = $state.raw<{ url: string; user: string; webdavPassword: string } | null>(null);
  let finishing = $state(false);
  let finishError = $state("");

  /** Steps of the chosen path; sync and salutation only where they make sense. */
  const steps = $derived.by((): Step[] => {
    const list: Step[] = [];
    if (path === "join") list.push("join");
    list.push("target", "password");
    if (path === "restore") list.push("restore");
    if (step === "sync" || (webdav && !session.sync?.configured)) list.push("sync");
    list.push("calendar");
    if (step === "salutation" || session.view?.profile.salutation == null) list.push("salutation");
    list.push("finish");
    return list;
  });
  const position = $derived(steps.indexOf(step) + 1);

  function start(p: Path) {
    path = p;
    step = p === "join" ? "join" : "target";
  }

  function next() {
    const i = steps.indexOf(step);
    const following = steps[i + 1] ?? "finish";
    if (step === "sync") webdav = null;
    step = following;
    if (following === "finish") void finish();
  }

  async function chooseSalutation(s: (typeof SALUTATIONS)[number]) {
    await session.act((svc) => svc.setSalutation(s));
    next();
  }

  async function finish() {
    if (!backup) return;
    finishing = true;
    finishError = "";
    if (await backup.backupNow()) {
      await goto(resolve("/"));
    } else {
      finishError = backup.error ? backupErrorText(backup.error, t) : t("backup.unreachable");
    }
    finishing = false;
  }
</script>

<h1>{t("setup.heading")}</h1>
{#if step !== "welcome"}
  <p class="hint">{t("setup.progress", { n: position, total: steps.length })}</p>
{/if}

{#if step === "welcome"}
  <p>{t("setup.intro")}</p>
  <div class="paths">
    <button onclick={() => start("new")}>{t("setup.path.new")}</button>
    <button class="secondary" onclick={() => start("restore")}>{t("setup.path.restore")}</button>
    <button class="secondary" onclick={() => start("join")}>{t("setup.path.join")}</button>
  </div>
{:else if step === "join"}
  <h2>{t("setup.join.heading")}</h2>
  <p class="hint">{t("setup.join.hint")}</p>
  <SyncSetupForm fixedMode="join" ondone={next} />
  <div class="row">
    <button class="secondary" onclick={() => (step = "welcome")}>{t("setup.back")}</button>
  </div>
{:else if step === "target"}
  <h2>{t("setup.target.heading")}</h2>
  <p>{t(path === "restore" ? "setup.target.restoreHint" : "setup.target.hint")}</p>
  <p class="hint">{t("backup.intro")}</p>
  <BackupTargetForm
    ondone={(access) => {
      webdav = access ?? null;
      next();
    }}
  />
  {#if path !== "join"}
    <div class="row">
      <button class="secondary" onclick={() => (step = "welcome")}>{t("setup.back")}</button>
    </div>
  {/if}
{:else if step === "password"}
  <h2>{t("setup.password.heading")}</h2>
  {#if path === "restore"}<p>{t("setup.password.restoreHint")}</p>{/if}
  <BackupPasswordForm ondone={next} />
{:else if step === "restore"}
  <h2>{t("setup.restore.heading")}</h2>
  <BackupRestore ondone={next} />
{:else if step === "sync"}
  <h2>{t("setup.sync.heading")}</h2>
  {#if session.pendingRecoveryKey}
    <RecoveryKeyCard />
  {:else if session.sync?.configured}
    <p>{t("setup.sync.done")}</p>
    <div class="row"><button onclick={next}>{t("setup.next")}</button></div>
  {:else}
    <p>{t("setup.sync.hint")}</p>
    <SyncSetupForm initial={webdav ?? undefined} />
    <div class="row"><button class="secondary" onclick={next}>{t("setup.sync.skip")}</button></div>
  {/if}
{:else if step === "calendar"}
  <h2>{t("calendar.heading")}</h2>
  <p class="hint">{t("setup.calendar.hint")}</p>
  <CalendarSettings />
  <div class="row">
    <button class={session.calendar?.configured ? "" : "secondary"} onclick={next}>
      {session.calendar?.configured ? t("setup.next") : t("setup.calendar.skip")}
    </button>
  </div>
{:else if step === "salutation"}
  <h2>{t("settings.salutationHeading")}</h2>
  <p>{t("setup.salutationQuestion")}</p>
  <div class="row">
    {#each SALUTATIONS as s (s)}
      <button onclick={() => chooseSalutation(s)}>{t(`salutation.${s}` as MessageKey)}</button>
    {/each}
  </div>
  <p class="hint">{t("setup.salutationHint")}</p>
{:else}
  <h2>{t("setup.finish.heading")}</h2>
  {#if finishing}
    <p role="status">{t("setup.finish.running")}</p>
  {:else if finishError}
    <p class="error" role="alert">{finishError}</p>
    <div class="row">
      <button onclick={finish}>{t("backup.retry")}</button>
      <button class="secondary" onclick={() => (step = "target")}>{t("backup.changeTarget")}</button>
      <button class="secondary" onclick={() => goto(resolve("/"))}>{t("setup.finish.later")}</button>
    </div>
  {/if}
{/if}

<style>
  .paths {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.75rem;
  }
</style>
