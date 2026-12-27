<script lang="ts">
  // Open quests on the start page, with campaign marker, recurrence icon and dates.
  import { resolve } from "$app/paths";
  import { session, type UserAction } from "../../app/session.svelte";
  import { openEntries } from "../../domain/lists";
  import type { Quest } from "../../domain/quests";
  import type { MessageKey } from "../../i18n/de";
  import { rhythmText } from "../../i18n/rhythm";
  import { dateParts } from "../../i18n/when";
  import CampaignMarker from "../CampaignMarker.svelte";
  import DoneButton from "../DoneButton.svelte";
  import EntryItem from "../EntryItem.svelte";
  import IconButton from "../IconButton.svelte";
  import LockedMarker from "../LockedMarker.svelte";
  import QuestForm from "../QuestForm.svelte";
  import HomeSection from "./HomeSection.svelte";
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
  const list = $derived(openEntries(view.quests, view.campaigns, "quest", session.today, hideScheduled));

  /** Campaign of a quest, if any */
  const campaignOf = (q: Quest) => (q.campaign ? view.campaigns.get(q.campaign) : undefined);

  /** Label of the recurrence icon, e.g. "Wiederkehrend: monatlich – Serie verwalten" */
  function repeatLabel(q: Quest): string | null {
    const tpl = q.template ? view.templates.get(q.template) : undefined;
    return tpl ? t("recurring.link", { rhythm: rhythmText(tpl.every, tpl.unit, t) }) : null;
  }
</script>

<HomeSection heading={t("quest.openHeading")} accent="quest" add={{ href: resolve("/quests/new"), label: t("quest.newHeading") }}>
  {#if list.visible.length === 0}
    <p class="hint">{t("quest.empty")}</p>
  {/if}
  <ul class="entries">
    {#each list.visible as q (q.id)}
      <EntryItem editing={editingId === q.id}>
        {#snippet editor()}
          <QuestForm
            initial={{ title: q.title, difficulty: q.difficulty, attribute: q.attribute, due: q.due, scheduled: q.scheduled }}
            dates
            repeatable={!q.template && !q.campaign}
            submitLabel={t("quest.save")}
            onsubmit={async ({ repeat, ...fields }) => {
              await act(async (s) => {
                await s.update(q.id, fields);
                // "Repeat" while editing: this quest becomes the first occurrence
                if (repeat) await s.makeRecurring(q.id, repeat);
              });
              editingId = null;
            }}
            oncancel={() => (editingId = null)}
          />
        {/snippet}
        {#snippet name()}
          {#if campaignOf(q)}<a class="marker" href={resolve(`/campaigns?c=${q.campaign}`)}><CampaignMarker campaign={campaignOf(q)!} /></a>{/if}{q.title}
        {/snippet}
        {#snippet actions()}
          <IconButton label={t("quest.edit")} onclick={() => (editingId = q.id)}><Icon name="pencil" /></IconButton>
          <DoneButton label={t("quest.complete")} onclick={() => act((s) => s.complete(q.id))} />
          <IconButton kind="danger" label={t("quest.delete")} onclick={() => act((s) => s.delete(q.id))}><Icon name="trash" /></IconButton>
        {/snippet}
        {#snippet meta()}
          {t(`difficulty.${q.difficulty}` as MessageKey)} · {t(`attribute.${q.attribute}` as MessageKey)}
          {#each dateParts(q, session.today, t) as part, i (i)}
            {" · "}<span class={{ overdue: part.overdue }}>{part.text}{#if part.overdue}<span class="visually-hidden">{t("quest.overdue")}</span>{/if}</span>
          {/each}
          {#if repeatLabel(q)}
            <a class="repeat-link" href={resolve("/recurring")} aria-label={repeatLabel(q)} title={repeatLabel(q)}><Icon name="repeat" /></a>
          {/if}
          <LockedMarker attribute={q.attribute} />
        {/snippet}
      </EntryItem>
    {/each}
  </ul>
  {#if list.hidden > 0}
    <p class="hint">{t("quest.hiddenScheduled", { count: list.hidden })}</p>
  {/if}
  <p class="hint links">
    <a href={resolve("/campaigns")}>{t("campaign.heading")} ›</a>
    {#if view.templates.size > 0}<a href={resolve("/recurring")}>{t("recurring.heading")} ›</a>{/if}
  </p>
</HomeSection>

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

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
  }
</style>
