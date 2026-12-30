<script lang="ts">
  import { resolve } from "$app/paths";
  // Reset (docs/de/Funktionen/Zuruecksetzen.md): choose the open entries to keep, then confirm explicitly.
  // Campaigns only as a whole, series with their open occurrence.
  import { goto } from "$app/navigation";
  import { session } from "../../lib/app/session.svelte";
  import { resetCandidates } from "../../lib/domain/reset";
  import type { MessageKey } from "../../lib/i18n/de";
  import Icon from "../../lib/components/Icon.svelte";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  let error = $state("");

  // Determine the candidates once on open so the list does not shift while choosing.
  // svelte-ignore state_referenced_locally
  const candidates = resetCandidates(view);
  const groups = (["jdis", "rituals", "quests", "templates", "campaigns"] as const)
    .map((key) => ({ key, items: candidates[key] as { id: string; title: string; openQuests?: number }[] }))
    .filter((g) => g.items.length > 0);
  const allIds = groups.flatMap((g) => g.items.map((i) => i.id));

  // Default: keep everything. Unchecked entries are removed.
  let keep = $state(new Set<string>(allIds));
  let confirming = $state(false);

  const removedCount = $derived(allIds.filter((id) => !keep.has(id)).length);

  function toggle(id: string, checked: boolean) {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- local copy, then replaces `keep` as a whole
    const next = new Set(keep);
    if (checked) next.add(id);
    else next.delete(id);
    keep = next;
  }

  async function run() {
    const selection = new Set(keep);
    error = await session.act((s) => s.reset(selection));
    if (!error) await goto(resolve("/"));
  }
</script>

<h1>{t("reset.heading")}</h1>

<p>{t("reset.intro")}</p>
<p class="hint">{t("reset.allDevices")}</p>

{#if groups.length === 0}
  <p class="hint">{t("reset.nothingOpen")}</p>
{:else}
  <div class="row">
    <button class="secondary" onclick={() => (keep = new Set(allIds))}>{t("reset.selectAll")}</button>
    <button class="secondary" onclick={() => (keep = new Set())}>{t("reset.selectNone")}</button>
  </div>

  {#each groups as g (g.key)}
    <fieldset>
      <legend>{t(`reset.group.${g.key}` as MessageKey)}</legend>
      {#each g.items as item (item.id)}
        <label class="item">
          <input type="checkbox" checked={keep.has(item.id)} onchange={(e) => toggle(item.id, e.currentTarget.checked)} />
          <span class="name">{item.title}</span>
          {#if item.openQuests !== undefined}
            <span class="meta">{t("reset.campaignQuests", { count: item.openQuests })}</span>
          {/if}
        </label>
      {/each}
    </fieldset>
  {/each}
{/if}

<p class="summary">{t("reset.summary", { removed: removedCount })}</p>

{#if confirming}
  <div class="confirm" role="alert">
    <p>{t("reset.confirm")}</p>
    <div class="row">
      <button class="danger" onclick={run}>{t("reset.confirmYes")}</button>
      <button class="secondary" onclick={() => (confirming = false)}>{t("quest.cancel")}</button>
    </div>
  </div>
{:else}
  <div class="actions">
    <button class="danger" onclick={() => (confirming = true)}>{t("reset.start")}</button>
    <button class="icon cancel" aria-label={t("quest.cancel")} title={t("quest.cancel")} onclick={() => goto(resolve("/settings"))}>
      <Icon name="close" />
    </button>
  </div>
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  fieldset {
    border: none;
    padding: 0;
    margin: 1rem 0;
  }

  legend {
    font-weight: 600;
    margin-bottom: 0.4rem;
    padding: 0;
  }

  .item {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.5rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid var(--divider);
  }

  .name {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .summary {
    font-weight: 600;
    margin-top: 1.5rem;
  }

  .confirm {
    border: 1px solid var(--danger);
    border-radius: 8px;
    padding: 0.75rem 1rem;
  }

  .confirm p {
    margin-top: 0;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 0.5rem;
  }

  .cancel {
    color: var(--text-muted);
  }

  .danger {
    color: var(--danger);
    border-color: var(--danger);
  }
</style>
