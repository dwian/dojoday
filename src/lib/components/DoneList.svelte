<script lang="ts">
  // Completed quests and JDIs, newest first, on the start page and the done page. Titles can be edited, entries moved to the trash.
  import { session, type UserAction } from "../app/session.svelte";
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

  const attributeKey = (a: Attribute) => `attribute.${a}` as MessageKey;
  const xpText = (q: Quest) => (q.lockedAtCompletion ? t("quest.lockedDone") : t("quest.xpValue", { xp: q.xp }));
  const metaText = (q: Quest) =>
    q.kind === "jdi"
      ? `${t("jdi.label")} · ${xpText(q)}`
      : `${xpText(q)}${q.xpAttribute ? ` · ${t(attributeKey(q.xpAttribute))}` : ""}`;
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
        <IconButton label={t("quest.edit")} onclick={() => (editingId = q.id)}><Icon name="pencil" /></IconButton>
        <IconButton kind="danger" label={t("quest.delete")} onclick={() => act((s) => s.delete(q.id))}><Icon name="trash" /></IconButton>
      {/snippet}
      {#snippet meta()}{metaText(q)}{/snippet}
    </EntryItem>
  {/each}
</ul>
