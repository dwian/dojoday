<script lang="ts">
  // Open quest or JDI with edit, done and delete buttons; used on the main page and on "Today".
  import type { Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import { session, type UserAction } from "../app/session.svelte";
  import type { Quest } from "../domain/quests";
  import type { MessageKey } from "../i18n/de";
  import { rhythmText } from "../i18n/rhythm";
  import { dateParts } from "../i18n/when";
  import CampaignMarker from "./CampaignMarker.svelte";
  import DoneButton from "./DoneButton.svelte";
  import EntryItem from "./EntryItem.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";
  import LockedMarker from "./LockedMarker.svelte";
  import QuestForm from "./QuestForm.svelte";

  interface Props {
    q: Quest;
    act: (action: UserAction) => Promise<void>;
    /** Entry being edited (shared by all lists of a page, so only one form is open) */
    editingId: string | null;
    /** Extra content below the info line, e.g. the supervision buttons */
    children?: Snippet;
  }

  let { q, act, editingId = $bindable(), children }: Props = $props();

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const jdi = $derived(q.kind === "jdi");
  const dates = $derived(dateParts(q, session.today, t));
  const campaign = $derived(q.campaign ? view.campaigns.get(q.campaign) : undefined);

  /** Label of the recurrence icon, e.g. "Wiederkehrend: monatlich – Serie verwalten" */
  const repeatLabel = $derived.by(() => {
    const tpl = q.template ? view.templates.get(q.template) : undefined;
    return tpl ? t("recurring.link", { rhythm: rhythmText(tpl.every, tpl.unit, t) }) : null;
  });
</script>

<EntryItem editing={editingId === q.id} showMeta={!jdi}>
  {#snippet editor()}
    <QuestForm
      initial={{ title: q.title, difficulty: q.difficulty, attribute: q.attribute, due: q.due, scheduled: q.scheduled }}
      titleOnly={jdi}
      dates={!jdi}
      repeatable={!jdi && !q.template && !q.campaign}
      submitLabel={t("quest.save")}
      onsubmit={async ({ repeat, ...fields }) => {
        await act(async (s) => {
          await s.update(q.id, jdi ? { title: fields.title } : fields);
          // "Repeat" while editing: this quest becomes the first occurrence
          if (repeat) await s.makeRecurring(q.id, repeat);
        });
        editingId = null;
      }}
      oncancel={() => (editingId = null)}
    />
  {/snippet}
  {#snippet name()}
    {#if campaign}<a class="marker" href={resolve(`/campaigns?c=${q.campaign}`)}><CampaignMarker {campaign} /></a>{/if}{q.title}
  {/snippet}
  {#snippet actions()}
    <IconButton label={t("quest.edit")} onclick={() => (editingId = q.id)}><Icon name="pencil" /></IconButton>
    <DoneButton label={t("quest.complete")} onclick={() => act((s) => s.complete(q.id))} />
    <IconButton kind="danger" label={t("quest.delete")} onclick={() => act((s) => s.delete(q.id))}><Icon name="trash" /></IconButton>
  {/snippet}
  {#snippet meta()}
    {t(`difficulty.${q.difficulty}` as MessageKey)} · {t(`attribute.${q.attribute}` as MessageKey)}
    {#each dates as part, i (i)}
      {" · "}<span class={{ overdue: part.overdue }}>{part.text}{#if part.overdue}<span class="visually-hidden">{t("quest.overdue")}</span>{/if}</span>
    {/each}
    {#if repeatLabel}
      <a class="repeat-link" href={resolve("/recurring")} aria-label={repeatLabel} title={repeatLabel}><Icon name="repeat" /></a>
    {/if}
    <LockedMarker attribute={q.attribute} />
  {/snippet}
  {@render children?.()}
</EntryItem>

<style>
  .marker {
    text-decoration: none;
  }

  .repeat-link {
    display: inline-flex;
    vertical-align: -0.1em;
    margin-left: 0.25rem;
    color: var(--text-muted);
  }

  .overdue {
    color: var(--danger);
    font-weight: 600;
  }
</style>
