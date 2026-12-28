<script lang="ts">
  // Completed quests and JDIs, newest first, on the main page and the done page. Titles can be
  // edited, entries moved to the trash, except in completed campaigns (they no longer change).
  import { session, type UserAction } from "../app/session.svelte";
  import { campaignStatus } from "../domain/campaigns";
  import type { Attribute } from "../domain/events";
  import type { Quest } from "../domain/quests";
  import type { MessageKey } from "../i18n/de";
  import EntryItem from "./EntryItem.svelte";
  import IconButton from "./IconButton.svelte";
  import QuestForm from "./QuestForm.svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    items: Quest[];
    onerror: (message: string) => void;
  }

  let { items, onerror }: Props = $props();

  const t = $derived(session.t);
  let editingId = $state<string | null>(null);

  async function act(action: UserAction) {
    onerror(await session.act(action));
  }

  const view = $derived(session.view!);
  const fixed = (q: Quest) => {
    const c = q.campaign ? view.campaigns.get(q.campaign) : undefined;
    return !!c && campaignStatus(c, view.quests) === "completed";
  };

  const attributeKey = (a: Attribute) => `attribute.${a}` as MessageKey;
  const xpText = (q: Quest) => (q.lockedAtCompletion ? t("quest.lockedDone") : t("quest.xpValue", { xp: q.xp }));
  /** Campaign name in front of the info line, as for open quests */
  const campaignPrefix = (q: Quest) => {
    const c = q.campaign ? view.campaigns.get(q.campaign) : undefined;
    return c ? `${c.title} · ` : "";
  };
  const metaText = (q: Quest) =>
    q.kind === "jdi"
      ? `${t("jdi.label")} · ${xpText(q)}`
      : `${campaignPrefix(q)}${xpText(q)}${q.xpAttribute ? ` · ${t(attributeKey(q.xpAttribute))}` : ""}`;
</script>

<ul class="entries">
  {#each items as q (q.id)}
    <EntryItem editing={editingId === q.id} muted>
      {#snippet editor()}
        <!-- Completed: title only; difficulty and attribute no longer change the XP. -->
        <QuestForm
          initial={{ title: q.title, difficulty: q.difficulty, attribute: q.attribute }}
          titleOnly
          submitLabel={t("quest.save")}
          onsubmit={async ({ title }) => {
            await act((s) => s.update(q.id, { title }));
            editingId = null;
          }}
          oncancel={() => (editingId = null)}
        />
      {/snippet}
      {#snippet name()}{q.title}{/snippet}
      {#snippet actions()}
        {#if !fixed(q)}
          <IconButton label={t("quest.edit")} onclick={() => (editingId = q.id)}><Icon name="pencil" /></IconButton>
          <IconButton kind="danger" label={t("quest.delete")} onclick={() => act((s) => s.delete(q.id))}><Icon name="trash" /></IconButton>
        {/if}
      {/snippet}
      {#snippet meta()}{metaText(q)}{/snippet}
    </EntryItem>
  {/each}
</ul>
