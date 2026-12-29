<script lang="ts">
  // Settings of the "Today" page: overdue quests and supervision windows, synced to all devices
  // (the missed supervisions lock the rewards everywhere).
  import { session } from "../app/session.svelte";
  import type { OverdueSettings, SupervisionWindow } from "../domain/events";
  import type { OverdueMode } from "../domain/today";
  import type { MessageKey } from "../i18n/de";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  const t = $derived(session.t);
  const MODES: readonly OverdueMode[] = ["show", "supervision"];
  const DURATIONS = [15, 30, 60, 120];
  const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

  /** Offered when supervision is chosen for the first time: every morning, half an hour. */
  const DEFAULT_SUPERVISION_WINDOW: SupervisionWindow = { days: [0, 1, 2, 3, 4, 5, 6], start: "08:00", minutes: 30 };

  // Copy of the synced settings; edited here, saved as a whole.
  let pref = $state<OverdueSettings>(structuredClone(session.view!.profile.overdue));
  let error = $state("");

  async function save() {
    const next = $state.snapshot(pref);
    error = await session.act((s) => s.setOverdue(next));
  }

  function chooseMode(mode: OverdueMode) {
    pref.mode = mode;
    if (mode === "supervision" && pref.windows.length === 0) pref.windows.push({ ...DEFAULT_SUPERVISION_WINDOW, days: [...DEFAULT_SUPERVISION_WINDOW.days] });
    save();
  }

  function toggleDay(i: number, day: number, on: boolean) {
    const days = pref.windows[i].days.filter((d) => d !== day);
    pref.windows[i].days = on ? [...days, day].sort() : days;
    save();
  }
</script>

<section>
  <h2>{t("settings.todayHeading")}</h2>
  <div class="row" role="radiogroup" aria-label={t("settings.overdueLabel")}>
    <span>{t("settings.overdueLabel")}:</span>
    {#each MODES as mode (mode)}
      <label class="choice">
        <input type="radio" name="overdue" checked={pref.mode === mode} onchange={() => chooseMode(mode)} />
        {t(`overdue.${mode}` as MessageKey)}
      </label>
    {/each}
  </div>

  {#if pref.mode === "supervision"}
    {#each pref.windows as w, i (i)}
      <fieldset class="window">
        <legend>{t("settings.supervisionWindow", { n: i + 1 })}</legend>
        <div class="days">
          {#each WEEKDAYS as day (day)}
            <label class="day">
              <input type="checkbox" checked={w.days.includes(day)} onchange={(e) => toggleDay(i, day, e.currentTarget.checked)} />
              {t(`weekday.${day}` as MessageKey)}
            </label>
          {/each}
        </div>
        <div class="row">
          <label>
            {t("settings.supervisionStart")}
            <input type="time" bind:value={w.start} onchange={save} required />
          </label>
          <label>
            {t("settings.supervisionDuration")}
            <select bind:value={w.minutes} onchange={save}>
              {#each DURATIONS as m (m)}
                <option value={m}>{t("settings.supervisionMinutes", { minutes: m })}</option>
              {/each}
            </select>
          </label>
          <IconButton
            kind="danger"
            label={t("settings.supervisionRemove")}
            onclick={() => {
              pref.windows.splice(i, 1);
              save();
            }}><Icon name="trash" /></IconButton
          >
        </div>
      </fieldset>
    {/each}
    <button
      class="secondary"
      onclick={() => {
        pref.windows.push({ ...DEFAULT_SUPERVISION_WINDOW, days: [5], start: "10:00", minutes: 120 });
        save();
      }}>{t("settings.supervisionAdd")}</button
    >
  {/if}
  <p class="hint">{t("settings.overdueHint")}</p>
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
</section>

<style>
  .choice {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-right: 1rem;
  }

  .window {
    border: 1px solid var(--divider);
    border-radius: 8px;
    margin: 0.75rem 0;
  }

  .days {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.75rem;
  }

  .day {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  .row {
    margin: 0.5rem 0 0;
  }
</style>
