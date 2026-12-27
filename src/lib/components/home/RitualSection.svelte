<script lang="ts">
  // Rituals on the start page: info line with streak, performing, checklist of items.
  import { resolve } from "$app/paths";
  import { session, type UserAction } from "../../app/session.svelte";
  import { checkedToday, ritualStatus, type Ritual } from "../../domain/rituals";
  import type { MessageKey } from "../../i18n/de";
  import { formatDay } from "../../i18n/list";
  import DoneButton from "../DoneButton.svelte";
  import EntryItem from "../EntryItem.svelte";
  import IconButton from "../IconButton.svelte";
  import LockedMarker from "../LockedMarker.svelte";
  import RitualForm from "../RitualForm.svelte";
  import HomeSection from "./HomeSection.svelte";
  import Icon from "../Icon.svelte";

  interface Props {
    act: (action: UserAction) => Promise<void>;
    /** Entry being edited (shared by all lists of the start page) */
    editingId: string | null;
  }

  let { act, editingId = $bindable() }: Props = $props();

  const t = $derived(session.t);
  const view = $derived(session.view!);
  const today = $derived(session.today);
  const rituals = $derived([...view.rituals.values()].filter((r) => !r.deleted));
  /** Status of all rituals relative to today */
  const statuses = $derived(new Map(rituals.map((r) => [r.id, ritualStatus(r, today)])));
  const statusOf = (r: Ritual) => statuses.get(r.id) ?? ritualStatus(r, today);

  /** Ritual whose checklist is open */
  let checklistId = $state<string | null>(null);

  /** Checks an item; the last one counts the execution and closes the list. */
  async function toggleStep(r: Ritual, stepId: string, checked: boolean) {
    const completes = checked && checkedToday(r, today).size + 1 === r.steps.length;
    await act((s) => s.checkStep(r.id, stepId, checked));
    if (completes) checklistId = null;
  }

  /** Parts of a ritual's info line: text or streak (shown as a flame). */
  type MetaPart = { text: string } | { streak: number };

  function ritualMeta(r: Ritual): MetaPart[] {
    const s = statusOf(r);
    const parts: MetaPart[] = [
      {
        text:
          r.frequency === "daily"
            ? t("ritual.timesPerDayOption", { times: r.timesPerDay })
            : t(`frequency.${r.frequency}` as MessageKey),
      },
      { text: t(`attribute.${r.attribute}` as MessageKey) },
    ];
    const ticked = checkedToday(r, today).size;
    if (r.steps.length > 0 && ticked > 0 && !s.completeToday) {
      parts.push({ text: t("ritual.stepsProgress", { done: ticked, total: r.steps.length }) });
    }
    if (r.frequency === "daily" && r.timesPerDay > 1 && !s.completeToday) {
      parts.push({ text: t("ritual.progress", { done: s.doneToday, times: r.timesPerDay }) });
    }
    if (s.streak > 0) parts.push({ streak: s.streak });
    if (s.dueBy) parts.push({ text: t("ritual.dueBy", { date: formatDay(s.dueBy, "de") }) });
    return parts;
  }

  /** Label of the done button; "XP ab …" only appears here (tooltip), not in the info line. */
  function performLabel(r: Ritual): string {
    const s = statusOf(r);
    if (s.completeToday) return t("ritual.doneToday");
    if (s.xpFrom) return `${t("ritual.perform")} – ${t("ritual.xpFrom", { date: formatDay(s.xpFrom, "de") })}`;
    return t("ritual.perform");
  }
</script>

<HomeSection heading={t("ritual.heading")} accent="ritual" add={{ href: resolve("/rituals/new"), label: t("ritual.newHeading") }}>
  {#if rituals.length === 0}
    <p class="hint">{t("ritual.empty")}</p>
  {/if}
  <ul class="entries">
    {#each rituals as r (r.id)}
      <EntryItem editing={editingId === r.id} muted={statusOf(r).completeToday}>
        {#snippet editor()}
          <RitualForm
            initial={{ title: r.title, difficulty: r.difficulty, attribute: r.attribute }}
            initialSteps={r.steps}
            submitLabel={t("quest.save")}
            onsubmit={async ({ title, difficulty, attribute, steps }) => {
              await act(async (s) => {
                await s.updateRitual(r.id, { title, difficulty, attribute });
                await s.setRitualSteps(r.id, steps);
              });
              editingId = null;
            }}
            oncancel={() => (editingId = null)}
          />
        {/snippet}
        {#snippet name()}{r.title}{/snippet}
        {#snippet actions()}
          <IconButton label={t("quest.edit")} onclick={() => (editingId = r.id)}><Icon name="pencil" /></IconButton>
          <DoneButton
            label={r.steps.length > 0 ? `${t("ritual.checklist")} – ${performLabel(r)}` : performLabel(r)}
            disabled={statusOf(r).completeToday}
            onclick={() => (r.steps.length > 0 ? (checklistId = checklistId === r.id ? null : r.id) : act((s) => s.performRitual(r.id)))}
          />
          <IconButton kind="danger" label={t("quest.delete")} onclick={() => act((s) => s.deleteRitual(r.id))}><Icon name="trash" /></IconButton>
        {/snippet}
        {#snippet meta()}
          {#each ritualMeta(r) as part, i (i)}
            <!-- Separator as expression: Svelte would drop whitespace at block boundaries. -->
            {#if i > 0}{" · "}{/if}
            {#if "streak" in part}
              <span class="streak" role="img" aria-label={t("ritual.streak", { streak: part.streak })} title={t("ritual.streak", { streak: part.streak })}>
                <Icon name="flame" />{part.streak}
              </span>
            {:else}
              {part.text}
            {/if}
          {/each}
          <LockedMarker attribute={r.attribute} />
        {/snippet}
        {#if checklistId === r.id && !statusOf(r).completeToday}
          <ul class="checklist">
            {#each r.steps as step (step.id)}
              <li>
                <label>
                  <input type="checkbox" checked={checkedToday(r, today).has(step.id)} onchange={(e) => toggleStep(r, step.id, e.currentTarget.checked)} />
                  {step.title}
                </label>
              </li>
            {/each}
          </ul>
        {/if}
      </EntryItem>
    {/each}
  </ul>
</HomeSection>

<style>
  /* Checklist below the ritual, full width */
  .checklist {
    grid-column: 1 / -1;
    list-style: none;
    padding: 0;
    margin: 0.3rem 0 0.1rem 0.25rem;
  }

  .checklist li {
    padding: 0.2rem 0;
  }

  .checklist label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
  }

  .streak {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    vertical-align: -0.1em;
    color: var(--streak);
  }
</style>
