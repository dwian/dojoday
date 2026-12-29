<script lang="ts">
  import { resolve } from "$app/paths";
  import { session } from "../../lib/app/session.svelte";
  import { toSyncError } from "../../lib/app/syncController.svelte";
  import SyncIcon from "../../lib/components/SyncIcon.svelte";
  import SyncStatus from "../../lib/components/SyncStatus.svelte";
  import CalendarSettings from "../../lib/components/CalendarSettings.svelte";
  import BackupSettings from "../../lib/components/BackupSettings.svelte";
  import CalendarSyncButton from "../../lib/components/CalendarSyncButton.svelte";
  import { SALUTATIONS, type Salutation } from "../../lib/domain/events";
  import type { MessageKey } from "../../lib/i18n/de";
  import { syncErrorText } from "../../lib/sync/errorText";
  import { DISPLAY_MODES, loadDisplayMode, saveDisplayMode, type DisplayMode } from "../../lib/app/displayMode";
  import { LANGUAGE_CHOICES, LANGUAGE_NAMES } from "../../lib/i18n/locale";
  import {
    START_PAGES,
    loadHideScheduled,
    loadStartPage,
    saveHideScheduled,
    saveStartPage,
    type StartPage,
  } from "../../lib/app/preferences";
  import TodaySettings from "../../lib/components/TodaySettings.svelte";
  import { deleteRemote, disconnect } from "../../lib/sync/setup";
  import SyncSetupForm from "../../lib/components/SyncSetupForm.svelte";
  import SyncPasswordForm from "../../lib/components/SyncPasswordForm.svelte";
  import RecoveryKeyCard from "../../lib/components/RecoveryKeyCard.svelte";
  import BackLink from "../../lib/components/BackLink.svelte";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const sync = $derived(session.sync);

  const salutationKey = (s: Salutation) => `salutation.${s}` as MessageKey;

  let displayMode = $state<DisplayMode>(loadDisplayMode());
  let hideScheduled = $state(loadHideScheduled());
  let startPage = $state<StartPage>(loadStartPage());
  function chooseDisplay(mode: DisplayMode) {
    displayMode = mode;
    saveDisplayMode(mode);
  }

  let busy = $state(false);
  let formError = $state("");

  let confirmDisconnect = $state(false);
  let changingPassword = $state(false);
  let confirmDelete = $state(false);
  let deleteUnderstood = $state(false);

  async function doDisconnect() {
    try {
      await disconnect();
      await session.resetSync();
    } catch (e) {
      formError = syncErrorText(toSyncError(e), t);
    }
    confirmDisconnect = false;
  }

  async function doDelete() {
    busy = true;
    try {
      await deleteRemote();
      await session.resetSync();
    } catch (e) {
      formError = syncErrorText(toSyncError(e), t);
    } finally {
      busy = false;
      confirmDelete = deleteUnderstood = false;
    }
  }
</script>

<nav class="top">
  <BackLink />
  <CalendarSyncButton setupTarget="#calendar" />
</nav>
<!-- Framed like the character card of the main page, so switching pages does not jump -->
<header class="card"><h1>{t("settings.heading")}</h1></header>

<section>
  <h2>{t("settings.salutationHeading")}</h2>
  <div class="row" role="radiogroup" aria-label={t("settings.salutationHeading")}>
    {#each SALUTATIONS as s (s)}
      <label class="choice">
        <input
          type="radio"
          name="salutation"
          checked={view.profile.salutation === s}
          onchange={() => session.act((svc) => svc.setSalutation(s))}
        />
        {t(salutationKey(s))}
      </label>
    {/each}
  </div>
</section>

<section>
  <h2>{t("settings.displayHeading")}</h2>
  <div class="row" role="radiogroup" aria-label={t("settings.displayHeading")}>
    {#each DISPLAY_MODES as mode (mode)}
      <label class="choice">
        <input type="radio" name="display" checked={displayMode === mode} onchange={() => chooseDisplay(mode)} />
        {t(`display.${mode}` as MessageKey)}
      </label>
    {/each}
  </div>
  <div class="row" role="radiogroup" aria-label={t("settings.language")}>
    <span>{t("settings.language")}:</span>
    {#each LANGUAGE_CHOICES as l (l)}
      <label class="choice">
        <input type="radio" name="language" checked={session.language === l} onchange={() => session.setLanguage(l)} />
        {l === "system" ? t("language.system") : LANGUAGE_NAMES[l]}
      </label>
    {/each}
  </div>
  <div class="row" role="radiogroup" aria-label={t("settings.startPage")}>
    <span>{t("settings.startPage")}:</span>
    {#each START_PAGES as p (p)}
      <label class="choice">
        <input
          type="radio"
          name="startPage"
          checked={startPage === p}
          onchange={() => {
            startPage = p;
            saveStartPage(p);
          }}
        />
        {t(`startPage.${p}` as MessageKey)}
      </label>
    {/each}
  </div>
  <label class="choice">
    <input type="checkbox" bind:checked={hideScheduled} onchange={() => saveHideScheduled(hideScheduled)} />
    {t("settings.hideScheduled")}
  </label>
  <p class="hint">{t("settings.displayHint")}</p>
</section>

<TodaySettings />

<section>
  <h2 class="with-icon">{t("sync.heading")} <SyncIcon /></h2>
  <SyncStatus />

  {#if session.pendingRecoveryKey}
    <RecoveryKeyCard />
  {:else if sync?.configured}
    <p>{t("sync.connectedTo", { url: sync.url ?? "", user: sync.user ?? "" })}</p>
    <div class="row">
      <button disabled={sync.running} onclick={() => sync?.run()}>{t("sync.now")}</button>
      {#if !confirmDisconnect && !confirmDelete && !changingPassword}
        <button class="secondary" onclick={() => (changingPassword = true)}>{t("sync.password.change")}</button>
        <button class="secondary" onclick={() => (confirmDisconnect = true)}>{t("sync.disconnect")}</button>
        <button class="secondary danger" onclick={() => (confirmDelete = true)}>{t("sync.deleteRemote")}</button>
      {/if}
    </div>
    {#if changingPassword}
      <SyncPasswordForm onclose={() => (changingPassword = false)} />
    {/if}
    {#if confirmDelete}
      <div class="card">
        <p>{t("sync.deleteRemoteConfirm")}</p>
        <label class="choice">
          <input type="checkbox" bind:checked={deleteUnderstood} />
          {t("sync.deleteRemoteUnderstood")}
        </label>
        <div class="row">
          <button class="danger" disabled={!deleteUnderstood || busy} onclick={doDelete}>
            {busy ? t("sync.working") : t("sync.deleteRemoteYes")}
          </button>
          <button class="secondary" onclick={() => (confirmDelete = deleteUnderstood = false)}>{t("sync.cancel")}</button>
        </div>
      </div>
    {/if}
    {#if confirmDisconnect}
      <div class="card">
        <p>{t("sync.disconnectConfirm")}</p>
        <div class="row">
          <button onclick={doDisconnect}>{t("sync.disconnectYes")}</button>
          <button class="secondary" onclick={() => (confirmDisconnect = false)}>{t("sync.cancel")}</button>
        </div>
      </div>
    {/if}
  {:else}
    <p class="hint">{t("sync.intro")}</p>
    <SyncSetupForm />
  {/if}

  {#if formError}
    <p class="error" role="alert">{formError}</p>
  {/if}
</section>

<section id="backup">
  <h2>{t("backup.heading")}</h2>
  <BackupSettings />
</section>

<section id="calendar">
  <h2>{t("calendar.heading")}</h2>
  <CalendarSettings />
</section>

<section>
  <h2>{t("settings.resetHeading")}</h2>
  <p class="hint">{t("settings.resetHint")}</p>
  <a href={resolve("/reset")}>{t("settings.resetLink")}</a>
</section>

<details class="advanced">
  <summary>{t("settings.advancedHeading")}</summary>
  <p class="hint">{t("settings.advancedHint")}</p>
  <a href={resolve("/time-machine")}>{t("timeMachine.heading")}</a>
</details>

<p class="hint licenses"><a href={resolve("/licenses")}>{t("settings.licensesLink")}</a></p>

<style>
  .advanced {
    margin-top: 2rem;
  }

  .licenses {
    margin-top: 2rem;
  }

  .advanced summary {
    cursor: pointer;
    font-weight: 600;
  }

  h1 {
    margin: 0;
  }

  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-right: 1rem;
  }

  .with-icon {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .danger {
    color: var(--danger);
    border-color: var(--danger);
  }

</style>
