<script lang="ts">
  // Recurring quest templates: rhythm and next date, edit, end or resume a series.
  // Changes apply to future occurrences.
  import { session } from "../../lib/app/session.svelte";
  import IconButton from "../../lib/components/IconButton.svelte";
  import {
    ATTRIBUTES,
    DIFFICULTIES,
    RECURRENCE_UNITS,
    type RecurringFields,
  } from "../../lib/domain/events";
  import type { RecurringTemplate } from "../../lib/domain/recurring";
  import type { MessageKey } from "../../lib/i18n/de";
  import { formatDay } from "../../lib/i18n/list";
  import { anchorText, rhythmText } from "../../lib/i18n/rhythm";
  import { parseDateTime } from "../../lib/domain/schedule";
  import Icon from "../../lib/components/Icon.svelte";
  import BackLink from "../../lib/components/BackLink.svelte";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  let error = $state("");

  const templates = $derived(
    [...view.templates.values()].sort((a, b) => Number(a.ended) - Number(b.ended) || a.title.localeCompare(b.title)),
  );

  /** Open occurrence of a template (at most one) */
  function openOccurrence(tpl: RecurringTemplate) {
    return [...view.quests.values()].find((q) => q.template === tpl.id && !q.completedAt && !q.deleted);
  }

  function nextText(tpl: RecurringTemplate): string | null {
    const q = openOccurrence(tpl);
    const p = q?.due ? parseDateTime(q.due) : null;
    if (!p) return null;
    return t("recurring.next", { when: formatDay(p.day, session.locale) + (p.time ? ` ${p.time}` : "") });
  }

  // Editing
  let editingId = $state<string | null>(null);
  let form = $state<RecurringFields | null>(null);

  function startEdit(tpl: RecurringTemplate) {
    editingId = tpl.id;
    form = {
      title: tpl.title,
      difficulty: tpl.difficulty,
      attribute: tpl.attribute,
      every: tpl.every,
      unit: tpl.unit,
      anchor: tpl.anchor,
    };
  }

  async function save(event: Event) {
    event.preventDefault();
    if (!editingId || !form) return;
    const id = editingId;
    const changes = { ...form, every: Math.min(Math.max(1, Math.trunc(form.every) || 1), 99) };
    error = await session.act((s) => s.updateRecurring(id, changes));
    editingId = null;
  }

  async function toggleEnded(tpl: RecurringTemplate) {
    error = await session.act((s) => (tpl.ended ? s.resumeRecurring(tpl.id) : s.endRecurring(tpl.id)));
  }
</script>

<nav><BackLink /></nav>
<h1>{t("recurring.heading")}</h1>

{#if templates.length === 0}
  <p class="hint">{t("recurring.empty")}</p>
{:else}
  <ul>
    {#each templates as tpl (tpl.id)}
      <li class={{ ended: tpl.ended }}>
        {#if editingId === tpl.id && form}
          <form class="edit" onsubmit={save}>
            <div class="line">
              <input class="title" aria-label={t("quest.titleLabel")} bind:value={form.title} />
              <button class="icon ok" type="submit" aria-label={t("quest.save")} title={t("quest.save")}><Icon name="check" /></button>
              <button class="icon cancel" type="button" aria-label={t("quest.cancel")} title={t("quest.cancel")} onclick={() => (editingId = null)}>
                <Icon name="close" />
              </button>
            </div>
            <div class="line">
              <select aria-label={t("quest.difficultyLabel")} bind:value={form.difficulty}>
                {#each DIFFICULTIES as d (d)}<option value={d}>{t(`difficulty.${d}` as MessageKey)}</option>{/each}
              </select>
              <select aria-label={t("quest.attributeLabel")} bind:value={form.attribute}>
                {#each ATTRIBUTES as a (a)}<option value={a}>{t(`attribute.${a}` as MessageKey)}</option>{/each}
              </select>
            </div>
            <div class="line">
              <input class="every" type="number" min="1" max="99" inputmode="numeric" aria-label={t("recurring.everyLabel")} bind:value={form.every} />
              <select aria-label={t("recurring.unitLabel")} bind:value={form.unit}>
                {#each RECURRENCE_UNITS as u (u)}<option value={u}>{t(`recurring.unit.${u}` as MessageKey, { n: form.every })}</option>{/each}
              </select>
              <select aria-label={t("recurring.anchorLabel")} bind:value={form.anchor}>
                <option value="calendar">{t("recurring.anchor.calendar")}</option>
                <option value="completion">{t("recurring.anchor.completion")}</option>
              </select>
            </div>
            <p class="hint">{t("recurring.futureHint")}</p>
          </form>
        {:else}
          <span class="name">{tpl.title}</span>
          <span class="actions">
            <IconButton label={t("recurring.edit")} onclick={() => startEdit(tpl)}><Icon name="pencil" /></IconButton>
            <button class="secondary" onclick={() => toggleEnded(tpl)}>
              {tpl.ended ? t("recurring.resume") : t("recurring.end")}
            </button>
          </span>
          <span class="meta">
            {rhythmText(tpl.every, tpl.unit, t)} · {anchorText(tpl.anchor, t)} · {t(`attribute.${tpl.attribute}` as MessageKey)}
            {#if tpl.ended}{" · "}{t("recurring.ended")}{:else if nextText(tpl)}{" · "}{nextText(tpl)}{/if}
          </span>
        {/if}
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

  li .meta,
  li .edit {
    grid-column: 1 / -1;
  }

  li.ended .name {
    color: var(--text-muted);
  }

  .name {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .actions {
    display: flex;
    gap: 0.35rem;
    align-items: center;
  }

  .edit {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .line {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }

  .line .title,
  .line select {
    flex: 1;
    min-width: 0;
  }

  .every {
    width: 4.5em;
  }


  .ok {
    color: var(--ok);
  }

  .cancel {
    color: var(--text-muted);
  }
</style>
