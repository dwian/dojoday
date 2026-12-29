<script lang="ts">
  // Trash: deleted quests, JDIs, rituals, campaigns (with all their open quests) and rewards. Entries can be
  // restored; there is no permanent delete because events are immutable (docs/Technik/Ereignisse.md).
  import { session } from "../../lib/app/session.svelte";
  import IconButton from "../../lib/components/IconButton.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import BackLink from "../../lib/components/BackLink.svelte";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  let error = $state("");

  const items = $derived([
    ...[...view.quests.values()]
      .filter((q) => q.deleted)
      .map((q) => ({ id: q.id, title: q.title, label: q.kind === "jdi" ? t("jdi.label") : null, type: "quest" as const })),
    ...[...view.rituals.values()]
      .filter((r) => r.deleted)
      .map((r) => ({ id: r.id, title: r.title, label: t("ritual.label"), type: "ritual" as const })),
    ...[...view.campaigns.values()]
      .filter((c) => c.deleted)
      .map((c) => ({ id: c.id, title: c.title, label: t("campaign.label"), type: "campaign" as const })),
    ...[...view.rewards.values()]
      .filter((r) => r.deleted)
      .map((r) => ({ id: r.id, title: r.title, label: t("reward.titleLabel"), type: "reward" as const })),
  ]);

  async function restore(id: string, type: "quest" | "ritual" | "campaign" | "reward") {
    error = await session.act((s) =>
      type === "ritual"
        ? s.restoreRitual(id)
        : type === "campaign"
          ? s.restoreCampaign(id)
          : type === "reward"
            ? s.restoreReward(id)
            : s.restore(id),
    );
  }
</script>

<nav><BackLink /></nav>
<h1>{t("trash.heading")}</h1>

{#if items.length === 0}
  <p class="hint">{t("trash.empty")}</p>
{:else}
  <ul>
    {#each items as item (item.id)}
      <li>
        <span class="name">{item.title}</span>
        <IconButton kind="ok" label={t("quest.restore")} onclick={() => restore(item.id, item.type)}><Icon name="recycle" /></IconButton>
        {#if item.label}<span class="meta">{item.label}</span>{/if}
      </li>
    {/each}
  </ul>
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  li {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: 0.5rem;
    row-gap: 0.15rem;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--divider);
  }

  li .meta {
    grid-column: 1 / -1;
  }

  .name {
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--text-muted);
    text-decoration: line-through;
  }

</style>
