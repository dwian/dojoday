<script lang="ts">
  import { resolve } from "$app/paths";
  // Create a new ritual, then return to the start page.
  import { goto } from "$app/navigation";
  import { session } from "../../../lib/app/session.svelte";
  import RitualForm, { type NewRitual } from "../../../lib/components/RitualForm.svelte";

  const t = $derived(session.t);
  let error = $state("");

  async function save({ steps, ...fields }: NewRitual) {
    error = await session.act((s) => s.createRitual({ ...fields, steps: steps.map((x) => x.title) }));
    if (!error) await goto(resolve(session.home));
  }
</script>

<h1>{t("ritual.newHeading")}</h1>

<RitualForm stacked autofocus submitLabel={t("ritual.add")} onsubmit={save} oncancel={() => goto(resolve(session.home))} />

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}
