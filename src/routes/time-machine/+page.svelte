<script lang="ts">
  // Time machine (docs/de/Funktionen/Zeitmaschine.md): choose a moment in the past or undo an earlier
  // journey, check the preview, confirm. A fresh backup is made before every journey.
  import { resolve } from "$app/paths";
  import { goto } from "$app/navigation";
  import { session } from "../../lib/app/session.svelte";
  import { toBackupError } from "../../lib/app/backupController.svelte";
  import { backupErrorText } from "../../lib/backup/errorText";
  import { hlcTime, untilTime } from "../../lib/domain/restore";
  import { levelFromXp } from "../../lib/domain/xp";
  import Icon from "../../lib/components/Icon.svelte";

  const t = $derived(session.t);
  const backup = $derived(session.backup);
  const journeys = $derived.by(() => {
    void session.view;
    return backup?.journeys() ?? [];
  });

  // Default: the last full hour, always in the past.
  const pad = (n: number) => String(n).padStart(2, "0");
  const opened = new Date();
  const today = `${opened.getFullYear()}-${pad(opened.getMonth() + 1)}-${pad(opened.getDate())}`;
  let day = $state(today);
  let time = $state(`${pad(opened.getHours())}:00`);
  let target = $state<string | null>(null);
  let understood = $state(false);
  let busy = $state(false);
  let error = $state("");
  let done = $state("");

  const preview = $derived(target && backup ? backup.previewTravel(target) : null);
  const openCount = $derived(
    preview ? [...preview.quests.values()].filter((q) => !q.completedAt && !q.deleted).length : 0,
  );

  function choose(until: string) {
    target = until;
    understood = false;
    error = done = "";
  }

  function chooseMoment() {
    const ms = new Date(`${day}T${time}`).getTime();
    if (Number.isNaN(ms) || ms >= Date.now()) {
      error = t("timeMachine.notPast");
      return;
    }
    choose(untilTime(ms));
  }

  async function travel() {
    if (!target || !backup) return;
    busy = true;
    error = "";
    try {
      await backup.timeTravel(target);
      done = t("timeMachine.done", { time: hlcTime(target) });
      target = null;
    } catch (e) {
      error = backupErrorText(toBackupError(e), t);
    } finally {
      busy = false;
    }
  }
</script>

<div class="top">
  <h1>{t("timeMachine.heading")}</h1>
  <button class="icon close" aria-label={t("timeMachine.close")} title={t("timeMachine.close")} onclick={() => goto(resolve("/settings"))}>
    <Icon name="close" />
  </button>
</div>
<p>{t("timeMachine.intro")}</p>
<p class="hint">{t("timeMachine.allDevices")}</p>

{#if !backup?.configured}
  <p>{t("timeMachine.needsBackup")}</p>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the path comes from resolve() -->
  <a href={resolve("/settings") + "#backup"}>{t("backup.setUpLink")}</a>
{:else}
  <section>
    <h2>{t("timeMachine.momentHeading")}</h2>
    <div class="row">
      <label class="field">
        {t("timeMachine.day")}
        <input type="date" max={today} bind:value={day} />
      </label>
      <label class="field">
        {t("timeMachine.time")}
        <input type="time" bind:value={time} />
      </label>
    </div>
    <button class="secondary" onclick={chooseMoment}>{t("timeMachine.preview")}</button>
  </section>

  {#if journeys.length > 0}
    <section>
      <h2>{t("timeMachine.journeysHeading")}</h2>
      <ul class="journeys">
        {#each journeys as j (j.at)}
          <li>
            <span>{t("timeMachine.journey", { at: hlcTime(j.at), until: hlcTime(j.until) })}</span>
            {#if !j.effective}<span class="hint">{t("timeMachine.journeyUndone")}</span>{/if}
            <button class="secondary" onclick={() => choose(j.before)}>{t("timeMachine.undoJourney")}</button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if preview && target}
    <section class="card" aria-live="polite">
      <h2>{t("timeMachine.previewHeading", { time: hlcTime(target) })}</h2>
      <p>
        {t("timeMachine.previewState", {
          level: levelFromXp(preview.totalXp),
          xp: preview.totalXp,
          open: openCount,
        })}
      </p>
      <p class="hint">{t("timeMachine.previewHint")}</p>
      <label class="choice">
        <input type="checkbox" bind:checked={understood} />
        {t("timeMachine.confirm")}
      </label>
      <div class="row">
        <button disabled={busy || !understood} onclick={travel}>
          {busy ? t("sync.working") : t("timeMachine.start")}
        </button>
        <button class="secondary" onclick={() => (target = null)}>{t("sync.cancel")}</button>
      </div>
    </section>
  {/if}
{/if}

{#if done}
  <p role="status">{done}</p>
{/if}
{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .close {
    color: var(--text-muted);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  .journeys {
    list-style: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .journeys li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }
</style>
