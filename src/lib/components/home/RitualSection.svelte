<script lang="ts">
  // Rituals on the main page.
  import { resolve } from "$app/paths";
  import { session, type UserAction } from "../../app/session.svelte";
  import { doneTodayRitual } from "../../domain/today";
  import DoneChip from "../DoneChip.svelte";
  import RitualEntry from "../RitualEntry.svelte";
  import HomeSection from "./HomeSection.svelte";

  interface Props {
    act: (action: UserAction) => Promise<void>;
    /** Entry being edited (shared by all lists of the main page) */
    editingId: string | null;
  }

  let { act, editingId = $bindable() }: Props = $props();

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const all = $derived([...view.rituals.values()].filter((r) => !r.deleted));
  /** Rituals performed today are hidden and counted next to the heading. */
  const rituals = $derived(all.filter((r) => !doneTodayRitual(r, session.today)));
  const doneToday = $derived(all.length - rituals.length);
</script>

<HomeSection heading={t("ritual.heading")} accent="ritual" add={{ href: resolve("/rituals/new"), label: t("ritual.newHeading") }}>
  {#snippet extra()}<DoneChip count={doneToday} />{/snippet}
  {#if all.length === 0}
    <p class="hint">{t("ritual.empty")}</p>
  {:else if rituals.length === 0}
    <p class="hint">{t("ritual.allDoneToday")}</p>
  {/if}
  <ul class="entries">
    {#each rituals as r (r.id)}
      <RitualEntry {r} {act} bind:editingId />
    {/each}
  </ul>
</HomeSection>
