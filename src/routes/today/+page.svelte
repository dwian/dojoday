<script lang="ts">
  // "Today": only what is due or scheduled for today, the rituals still open and all JDIs
  // (docs/Funktionen/Heute.md). Overdue quests either appear in the list or wait for a supervision.
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { session, type UserAction } from "../../lib/app/session.svelte";
  import BackupNotice from "../../lib/components/home/BackupNotice.svelte";
  import HomeSection from "../../lib/components/home/HomeSection.svelte";
  import JdiSection from "../../lib/components/home/JdiSection.svelte";
  import PageNav from "../../lib/components/home/PageNav.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import QuestEntry from "../../lib/components/QuestEntry.svelte";
  import RitualEntry from "../../lib/components/RitualEntry.svelte";
  import { readyRewards } from "../../lib/domain/rewards";
  import { inSupervision, moveDue, nextSupervision, todayContent } from "../../lib/domain/today";
  import type { Quest } from "../../lib/domain/quests";
  import { formatLongDay, formatWeekdayTime } from "../../lib/i18n/list";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const today = $derived(session.today);

  // Synced setting (profile)
  const overduePref = $derived(view.profile.overdue);

  let actionError = $state("");
  let editingId = $state<string | null>(null);

  async function act(action: UserAction) {
    actionError = await session.act(action);
  }

  // Clock for the supervision windows; also starts a new day while the page stays open.
  let now = $state(new Date());
  onMount(() => {
    const timer = setInterval(() => {
      now = new Date();
      if (session.service && session.service.today() !== session.today) session.refresh();
    }, 30_000);
    return () => clearInterval(timer);
  });

  const readyCount = $derived(session.rewardsLocked ? 0 : readyRewards(view.rewards, view).length);
  const content = $derived(todayContent(view.quests, view.campaigns, view.rituals, today, now));

  /** Supervision started by hand outside the windows (also from the locked rewards page) */
  let manual = $state(page.url.searchParams.has("campfire"));
  const supervisionMode = $derived(overduePref.mode === "supervision");
  const inWindow = $derived(supervisionMode && inSupervision(overduePref.windows, now));
  const supervising = $derived(supervisionMode && (manual || (inWindow && content.overdue.length > 0)));
  const next = $derived(supervisionMode ? nextSupervision(overduePref.windows, now) : null);

  /** Quests in the list: overdue ones first unless they wait for the supervision */
  const quests = $derived(supervisionMode ? content.quests : [...content.overdue, ...content.quests]);
  const nothing = $derived(
    quests.length === 0 && content.rituals.length === 0 && content.jdis.length === 0 && !supervising,
  );

  function move(q: Quest, days: number) {
    return act((s) => s.update(q.id, { due: moveDue(q.due, today, days) }));
  }
</script>

{#if view.profile.salutation !== null}
  <PageNav current="today" />

  <!-- Framed like the character card of the main page, so switching pages does not jump -->
  <header class="card">
    <h1>{t("today.heading")}</h1>
    <span class="date">{formatLongDay(today, session.locale)}</span>
    <span class="right">
      {#if content.doneToday > 0}
        <a class="done" href={resolve("/done")} title={t("today.doneLabel", { count: content.doneToday })} aria-label={t("today.doneLabel", { count: content.doneToday })}>
          <Icon name="check" size={16} />{content.doneToday}
        </a>
      {/if}
      {#if readyCount > 0}
        <a class="trophy" href={resolve("/rewards")} title={t("reward.readyCount", { count: readyCount })} aria-label={t("reward.readyCount", { count: readyCount })}>
          <Icon name="trophy" size={18} />
        </a>
      {/if}
    </span>
  </header>

  {#if session.service?.updateRequired}
    <p class="notice" role="status">{t("update.required")}</p>
  {/if}
  <BackupNotice />

  {#if supervising}
    <section class="card supervision" aria-labelledby="supervision-heading">
      <h2 id="supervision-heading">{t("supervision.heading")}</h2>
      {#if content.overdue.length > 0}
        <p class="hint">{t("supervision.hint")}</p>
        <ul class="entries">
          {#each content.overdue as q (q.id)}
            <QuestEntry {q} {act} bind:editingId>
              <span class="moves">
                <button class="secondary small" onclick={() => move(q, 0)}>{t("supervision.toToday")}</button>
                <button class="secondary small" onclick={() => move(q, 1)}>{t("supervision.toTomorrow")}</button>
              </span>
            </QuestEntry>
          {/each}
        </ul>
      {:else}
        <p>{t("supervision.empty")}</p>
      {/if}
      {#if manual}
        <div class="row end"><button onclick={() => (manual = false)}>{t("supervision.finish")}</button></div>
      {/if}
    </section>
  {/if}

  <JdiSection {act} bind:editingId />

  {#if content.rituals.length > 0}
    <HomeSection heading={t("ritual.heading")} accent="ritual">
      <ul class="entries">
        {#each content.rituals as r (r.id)}
          <RitualEntry {r} {act} bind:editingId />
        {/each}
      </ul>
    </HomeSection>
  {/if}

  <HomeSection heading={t("quest.openHeading")} accent="quest" add={{ href: resolve("/quests/new"), label: t("quest.newHeading") }}>
    {#if quests.length === 0}
      <p class="hint">{t("today.noQuests")}</p>
    {/if}
    <ul class="entries">
      {#each quests as q (q.id)}
        <QuestEntry {q} {act} bind:editingId />
      {/each}
    </ul>
  </HomeSection>

  {#if supervisionMode && !supervising && content.overdue.length > 0}
    <p class="hint waiting">
      {t("today.overdueWaiting", { count: content.overdue.length })}
      {#if next}{t("today.nextSupervision", { when: formatWeekdayTime(next, session.locale) })}{/if}
      <button class="link" onclick={() => (manual = true)}>{t("today.superviseNow")}</button>
    </p>
  {/if}

  {#if nothing}
    <p class="hint">{content.doneToday > 0 ? t("today.allDone") : t("today.empty")}</p>
  {/if}

  {#if actionError}
    <p class="error" role="alert">{actionError}</p>
  {/if}
{/if}

<style>
  h1 {
    margin: 0;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.75rem;
  }

  .date {
    color: var(--text-muted);
  }

  /* A reward is ready: trophy on the right, leads to the rewards page */
  .trophy {
    display: inline-flex;
    align-items: center;
    color: var(--crown);
  }

  /* Done count and trophy on the right of the header */
  .right {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    margin-left: auto;
  }

  /* Completed today: count with check mark, leads to the done list */
  .done {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    color: var(--ok);
    font-weight: 600;
    text-decoration: none;
  }

  /* Colored frame so the supervision catches the eye; amber, not red (no alarm) */
  .supervision {
    margin-top: 1rem;
    border: 2px solid var(--warn);
  }

  .supervision h2 {
    margin-top: 0;
  }

  .moves {
    grid-column: 1 / -1;
    display: flex;
    gap: 0.5rem;
    margin-top: 0.25rem;
  }

  button.small {
    padding: 0.2em 0.8em;
    font-size: 0.9rem;
  }

  .end {
    justify-content: flex-end;
    margin-bottom: 0;
  }

  .waiting {
    margin-top: 1.5rem;
  }

  /* Looks like a link, stays a button */
  button.link {
    border: none;
    padding: 0;
    background: none;
    color: var(--link);
    font-weight: 600;
    font-size: inherit;
  }
</style>
