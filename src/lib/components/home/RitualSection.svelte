<script lang="ts">
  // Rituals on the main page.
  import { resolve } from "$app/paths";
  import { session, type UserAction } from "../../app/session.svelte";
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
  const rituals = $derived([...view.rituals.values()].filter((r) => !r.deleted));
</script>

<HomeSection heading={t("ritual.heading")} accent="ritual" add={{ href: resolve("/rituals/new"), label: t("ritual.newHeading") }}>
  {#if rituals.length === 0}
    <p class="hint">{t("ritual.empty")}</p>
  {/if}
  <ul class="entries">
    {#each rituals as r (r.id)}
      <RitualEntry {r} {act} bind:editingId />
    {/each}
  </ul>
</HomeSection>
