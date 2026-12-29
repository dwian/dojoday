<script lang="ts">
  // Main page: character, JDIs, rituals, quests and completed entries.
  import { resolve } from "$app/paths";
  import { session, type UserAction } from "../lib/app/session.svelte";
  import { loadHideScheduled } from "../lib/app/preferences";
  import DoneList from "../lib/components/DoneList.svelte";
  import CharacterCard from "../lib/components/home/CharacterCard.svelte";
  import BackupNotice from "../lib/components/home/BackupNotice.svelte";
  import HomeSection from "../lib/components/home/HomeSection.svelte";
  import JdiSection from "../lib/components/home/JdiSection.svelte";
  import QuestSection from "../lib/components/home/QuestSection.svelte";
  import RitualSection from "../lib/components/home/RitualSection.svelte";
  import PageNav from "../lib/components/home/PageNav.svelte";
  import { DONE_PREVIEW, completedNewestFirst } from "../lib/domain/lists";

  const t = $derived(session.t);
  // The layout renders this page only once the state is loaded.
  const view = $derived(session.view!);

  let actionError = $state("");
  /** Entry being edited; shared so only one form is open at a time */
  let editingId = $state<string | null>(null);
  // Per-device setting; read when the page opens (again after returning from the settings).
  const hideScheduled = loadHideScheduled();

  async function act(action: UserAction) {
    actionError = await session.act(action);
  }

  const done = $derived(completedNewestFirst(view.quests.values()));
</script>

{#if view.profile.salutation !== null}
  <PageNav current="main" />

  {#if session.service?.updateRequired}
    <p class="notice" role="status">{t("update.required")}</p>
  {/if}

  <BackupNotice />


  <CharacterCard />
  <JdiSection {act} bind:editingId />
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
  .more {
    margin-left: 0.75rem;
    font-size: 0.95rem;
  }
</style>
