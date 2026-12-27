<script lang="ts">
  // Start page: character, JDIs, rituals, quests and completed entries. On first start (no
  // salutation yet) it hands over to the setup assistant.
  import { resolve } from "$app/paths";
  import { goto } from "$app/navigation";
  import { session, type UserAction } from "../lib/app/session.svelte";
  import { loadHideScheduled } from "../lib/app/preferences";
  import DoneList from "../lib/components/DoneList.svelte";
  import CharacterCard from "../lib/components/home/CharacterCard.svelte";
  import BackupNotice from "../lib/components/home/BackupNotice.svelte";
  import HomeSection from "../lib/components/home/HomeSection.svelte";
  import JdiSection from "../lib/components/home/JdiSection.svelte";
  import QuestSection from "../lib/components/home/QuestSection.svelte";
  import RitualSection from "../lib/components/home/RitualSection.svelte";
  import SyncIcon from "../lib/components/SyncIcon.svelte";
  import { rewardPending } from "../lib/domain/campaigns";
  import { DONE_PREVIEW, completedNewestFirst } from "../lib/domain/lists";
  import Icon from "../lib/components/Icon.svelte";

  const t = $derived(session.t);
  // The layout renders this page only once the state is loaded.
  const view = $derived(session.view!);

  let actionError = $state("");
  /** Entry being edited; shared so only one form is open at a time */
  let editingId = $state<string | null>(null);
  // Per-device setting; read when the page opens (again after returning from the settings).
  const hideScheduled = loadHideScheduled();

  $effect(() => {
    if (view.profile.salutation === null) void goto(resolve("/setup"));
  });

  async function act(action: UserAction) {
    actionError = await session.act(action);
  }

  const done = $derived(completedNewestFirst(view.quests.values()));
  /** Completed campaigns whose reward waits to be claimed */
  const pendingRewards = $derived([...view.campaigns.values()].filter((c) => rewardPending(c, view.quests)));
</script>

{#if view.profile.salutation !== null}
  <nav>
    <SyncIcon />
    <a class="icon-link" href={resolve("/trash")} aria-label={t("nav.trash")} title={t("nav.trash")}><Icon name="trash" /></a>
    <a class="icon-link" href={resolve("/settings")} aria-label={t("nav.settings")} title={t("nav.settings")}><Icon name="gear" /></a>
  </nav>

  {#if session.service?.updateRequired}
    <p class="notice" role="status">{t("update.required")}</p>
  {/if}

  <BackupNotice />

  {#each pendingRewards as c (c.id)}
    <p class="notice" role="status">
      <a href={resolve(`/campaigns?c=${c.id}`)}>{t("campaign.rewardPending", { reward: c.reward })}</a>
    </p>
  {/each}

  <CharacterCard />
  <JdiSection {act} {hideScheduled} bind:editingId />
  <RitualSection {act} bind:editingId />
  <QuestSection {act} {hideScheduled} bind:editingId />

  {#if done.length > 0}
    <HomeSection heading={t("quest.doneHeading", { count: done.length })}>
      {#snippet extra()}
        {#if done.length > DONE_PREVIEW}
          <a class="more" href={resolve("/done")} aria-label={t("done.moreLabel", { count: done.length })}>{t("done.more")} ›</a>
        {/if}
      {/snippet}
      <DoneList items={done.slice(0, DONE_PREVIEW)} onerror={(m) => (actionError = m)} />
    </HomeSection>
  {/if}

  {#if actionError}
    <p class="error" role="alert">{actionError}</p>
  {/if}
{/if}

<style>
  nav {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 0.75rem;
  }

  .more {
    margin-left: 0.75rem;
    font-size: 0.95rem;
  }
</style>
