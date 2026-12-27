<script lang="ts">
  // JDIs: quick entry and open JDIs; on the main page and on "Today".
  import { session, type UserAction } from "../../app/session.svelte";
  import { openEntries } from "../../domain/lists";
  import { doneTodayByKind } from "../../domain/today";
  import DoneChip from "../DoneChip.svelte";
  import QuestEntry from "../QuestEntry.svelte";
  import QuestForm from "../QuestForm.svelte";

  interface Props {
    act: (action: UserAction) => Promise<void>;
    /** Entry being edited (shared by all lists of the page) */
    editingId: string | null;
  }

  let { act, editingId = $bindable() }: Props = $props();

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const doneToday = $derived(doneTodayByKind(view.quests, view.rituals, session.today).jdi);
  const list = $derived(openEntries(view.quests, view.campaigns, "jdi", session.today, false).visible);
</script>

<h2>{t("jdi.heading")}<DoneChip count={doneToday} /></h2>
<QuestForm titleOnly placeholder={t("jdi.placeholder")} submitLabel={t("jdi.add")} onsubmit={({ title }) => act((s) => s.createJdi(title))} />
{#if list.length === 0}
  <p class="hint">{t("jdi.empty")}</p>
{/if}
<ul class="entries">
  {#each list as q (q.id)}
    <QuestEntry {q} {act} bind:editingId />
  {/each}
</ul>

<style>
  /* Section color (colorful only in the rainbow scheme) */
  h2 {
    color: var(--accent-jdi);
  }
</style>
