<script lang="ts">
  // Main page: character, JDIs, rituals and quests. Entries completed today are counted next to
  // the section headings; all completed entries are on the done page.
  import { session, type UserAction } from "../lib/app/session.svelte";
  import { loadHideScheduled } from "../lib/app/preferences";
  import CharacterCard from "../lib/components/home/CharacterCard.svelte";
  import BackupNotice from "../lib/components/home/BackupNotice.svelte";
  import JdiSection from "../lib/components/home/JdiSection.svelte";
  import QuestSection from "../lib/components/home/QuestSection.svelte";
  import RitualSection from "../lib/components/home/RitualSection.svelte";
  import PageNav from "../lib/components/home/PageNav.svelte";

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

  {#if actionError}
    <p class="error" role="alert">{actionError}</p>
  {/if}
{/if}
