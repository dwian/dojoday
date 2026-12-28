<script lang="ts">
  // JDIs on the start page: quick entry and open JDIs.
  import { session, type UserAction } from "../../app/session.svelte";
  import { openEntries } from "../../domain/lists";
  import DoneButton from "../DoneButton.svelte";
  import EntryItem from "../EntryItem.svelte";
  import IconButton from "../IconButton.svelte";
  import QuestForm from "../QuestForm.svelte";
  import Icon from "../Icon.svelte";

  interface Props {
    act: (action: UserAction) => Promise<void>;
    /** Entry being edited (shared by all lists of the start page) */
    editingId: string | null;
  }

  let { act, editingId = $bindable() }: Props = $props();

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const list = $derived(openEntries(view.quests, view.campaigns, "jdi", session.today, false).visible);
</script>

<h2>{t("jdi.heading")}</h2>
<QuestForm titleOnly placeholder={t("jdi.placeholder")} submitLabel={t("jdi.add")} onsubmit={({ title }) => act((s) => s.createJdi(title))} />
{#if list.length === 0}
  <p class="hint">{t("jdi.empty")}</p>
{/if}
<ul class="entries">
  {#each list as q (q.id)}
    <EntryItem editing={editingId === q.id}>
      {#snippet editor()}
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
        <DoneButton label={t("quest.complete")} onclick={() => act((s) => s.complete(q.id))} />
        <IconButton kind="danger" label={t("quest.delete")} onclick={() => act((s) => s.delete(q.id))}><Icon name="trash" /></IconButton>
      {/snippet}
    </EntryItem>
  {/each}
</ul>

<style>
  /* Section color (colorful only in the rainbow scheme) */
  h2 {
    color: var(--accent-jdi);
  }
</style>
