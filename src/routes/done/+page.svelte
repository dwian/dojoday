<script lang="ts">
  import { resolve } from "$app/paths";
  // All completed quests and JDIs, newest first.
  import { session } from "../../lib/app/session.svelte";
  import DoneList from "../../lib/components/DoneList.svelte";
  import { completedNewestFirst } from "../../lib/domain/lists";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const done = $derived(completedNewestFirst(view.quests.values()));
  let error = $state("");
</script>

<nav><a href={resolve("/")}>← {t("nav.back")}</a></nav>
<h1>{t("done.heading")}</h1>

{#if done.length === 0}
  <p class="hint">{t("done.empty")}</p>
{:else}
  <DoneList items={done} onerror={(m) => (error = m)} />
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}
