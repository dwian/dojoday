<script lang="ts">
  // JDIs on the start page: quick entry and open JDIs.
  import { session, type UserAction } from "../../app/session.svelte";
  import { openEntries } from "../../domain/lists";
  import { dateParts } from "../../i18n/when";
  import DoneButton from "../DoneButton.svelte";
  import EntryItem from "../EntryItem.svelte";
  import IconButton from "../IconButton.svelte";
  import QuestForm from "../QuestForm.svelte";
  import Icon from "../Icon.svelte";

  interface Props {
    act: (action: UserAction) => Promise<void>;
    /** Entry being edited (shared by all lists of the start page) */
    editingId: string | null;
    hideScheduled: boolean;
  }

  let { act, editingId = $bindable(), hideScheduled }: Props = $props();

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const list = $derived(openEntries(view.quests, view.campaigns, "jdi", session.today, hideScheduled));
</script>

<h2>{t("jdi.heading")}</h2>
<QuestForm titleOnly placeholder={t("jdi.placeholder")} submitLabel={t("jdi.add")} onsubmit={({ title }) => act((s) => s.createJdi(title))} />
{#if list.visible.length === 0}
  <p class="hint">{t("jdi.empty")}</p>
{/if}
<ul class="entries">
  {#each list.visible as q (q.id)}
    <EntryItem editing={editingId === q.id} showMeta={dateParts(q, session.today, t).length > 0}>
      {#snippet editor()}
        <QuestForm
          initial={{ title: q.title, difficulty: q.difficulty, attribute: q.attribute, due: q.due, scheduled: q.scheduled }}
          titleOnly
          dates
          submitLabel={t("quest.save")}
          onsubmit={async ({ title, due, scheduled }) => {
            await act((s) => s.update(q.id, { title, due, scheduled }));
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
      {#snippet meta()}
        {#each dateParts(q, session.today, t) as part, i (i)}
          {#if i > 0}{" · "}{/if}<span class={{ overdue: part.overdue }}>{part.text}{#if part.overdue}<span class="visually-hidden">{t("quest.overdue")}</span>{/if}</span>
        {/each}
      {/snippet}
    </EntryItem>
  {/each}
</ul>
{#if list.hidden > 0}
  <p class="hint">{t("quest.hiddenScheduled", { count: list.hidden })}</p>
{/if}

<style>
  /* Section color (colorful only in the rainbow scheme) */
  h2 {
    color: var(--accent-jdi);
  }

  .overdue {
    color: var(--danger);
    font-weight: 600;
  }
</style>
