<script lang="ts">
  // Open quests on the main page.
  import { resolve } from "$app/paths";
  import { session, type UserAction } from "../../app/session.svelte";
  import { openEntries } from "../../domain/lists";
  import { doneTodayByKind } from "../../domain/today";
  import DoneChip from "../DoneChip.svelte";
  import QuestEntry from "../QuestEntry.svelte";
  import HomeSection from "./HomeSection.svelte";

  interface Props {
    act: (action: UserAction) => Promise<void>;
    /** Entry being edited (shared by all lists of the main page) */
    editingId: string | null;
    hideScheduled: boolean;
  }

  let { act, editingId = $bindable(), hideScheduled }: Props = $props();

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const doneToday = $derived(doneTodayByKind(view.quests, view.rituals, session.today).quest);
  const list = $derived(openEntries(view.quests, view.campaigns, "quest", session.today, hideScheduled));
</script>

<HomeSection heading={t("quest.openHeading")} accent="quest" add={{ href: resolve("/quests/new"), label: t("quest.newHeading") }}>
  {#snippet extra()}<DoneChip count={doneToday} />{/snippet}
  {#if list.visible.length === 0}
    <p class="hint">{t("quest.empty")}</p>
  {/if}
  <ul class="entries">
    {#each list.visible as q (q.id)}
      <QuestEntry {q} {act} bind:editingId />
    {/each}
  </ul>
  {#if list.hidden > 0}
    <p class="hint">{t("quest.hiddenScheduled", { count: list.hidden })}</p>
  {/if}
  <p class="hint links">
    <a href={resolve("/campaigns")}>{t("campaign.heading")} ›</a>
    {#if view.templates.size > 0}<a href={resolve("/recurring")}>{t("recurring.heading")} ›</a>{/if}
    <a href={resolve("/done")}>{t("done.heading")} ›</a>
  </p>
</HomeSection>

<style>
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }
</style>
