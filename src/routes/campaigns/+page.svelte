<script lang="ts">
  import { resolve } from "$app/paths";
  // Campaign page: choose a campaign from a select, below all its quests with predecessor and
  // status. Campaigns and their quests are created and edited here.
  import { page } from "$app/state";
  import { session, type UserAction } from "../../lib/app/session.svelte";
  import CampaignForm from "../../lib/components/CampaignForm.svelte";
  import CampaignMarker from "../../lib/components/CampaignMarker.svelte";
  import DoneButton from "../../lib/components/DoneButton.svelte";
  import EntryItem from "../../lib/components/EntryItem.svelte";
  import IconButton from "../../lib/components/IconButton.svelte";
  import QuestForm from "../../lib/components/QuestForm.svelte";
  import {
    MAX_REGULAR_CAMPAIGNS,
    campaignQuests,
    campaignStatus,
    isUnlocked,
    predecessorOptions,
    rewardPending,
    runningCampaigns,
    type Campaign,
  } from "../../lib/domain/campaigns";
  import type { CampaignFields } from "../../lib/domain/events";
  import type { Quest } from "../../lib/domain/quests";
  import type { MessageKey } from "../../lib/i18n/de";
  import { dateParts } from "../../lib/i18n/when";
  import Icon from "../../lib/components/Icon.svelte";
  import BackLink from "../../lib/components/BackLink.svelte";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  let error = $state("");

  async function act(action: UserAction) {
    error = await session.act(action);
  }

  /** Existing campaigns: skygate first, then running, then completed, each by title. */
  const campaigns = $derived(
    [...view.campaigns.values()]
      .filter((c) => !c.deleted)
      .sort(
        (a, b) =>
          Number(b.id === view.profile.skygate) - Number(a.id === view.profile.skygate) ||
          Number(campaignStatus(a.id, view.quests) === "completed") -
            Number(campaignStatus(b.id, view.quests) === "completed") ||
          a.title.localeCompare(b.title),
      ),
  );

  // Selection from the link (?c=…), otherwise the first campaign
  let selectedId = $state<string>(page.url.searchParams.get("c") ?? "");
  const selected = $derived<Campaign | undefined>(
    campaigns.find((c) => c.id === selectedId) ?? campaigns[0],
  );

  /** Form shown: new campaign, edit campaign or none */
  let formMode = $state<"new" | "edit" | null>(null);
  let confirmDelete = $state(false);
  let editingQuest = $state<string | null>(null);

  async function saveCampaign(fields: CampaignFields & { skygate: boolean }) {
    const { skygate, ...rest } = fields;
    if (formMode === "new") {
      await act(async (s) => {
        const id = await s.createCampaign(rest, skygate);
        if (id) selectedId = id;
      });
    } else if (selected) {
      const id = selected.id;
      await act(async (s) => {
        await s.updateCampaign(id, rest);
        const isSkygate = view.profile.skygate === id;
        if (skygate && !isSkygate) await s.setSkygate(id);
        if (!skygate && isSkygate) await s.setSkygate(null);
      });
    }
    formMode = null;
  }

  async function deleteSelected() {
    if (!selected) return;
    const id = selected.id;
    confirmDelete = false;
    await act((s) => s.deleteCampaign(id));
    selectedId = "";
  }

  const quests = $derived(selected ? campaignQuests(selected.id, view.quests) : []);
  const doneCount = $derived(quests.filter((q) => q.completedAt).length);

  /** Limit reached: four regular campaigns are running and a skygate campaign is running too */
  const limitReached = $derived.by(() => {
    const running = runningCampaigns(view.campaigns, view.quests);
    const skygate = view.profile.skygate;
    const regular = [...running].filter((id) => id !== skygate).length;
    return regular >= MAX_REGULAR_CAMPAIGNS && !!skygate && running.has(skygate);
  });
  const titleOf = (id: string) => view.quests.get(id)?.title ?? "";

  function status(q: Quest): "done" | "unlocked" | "locked" {
    if (q.completedAt) return "done";
    return isUnlocked(q, view.quests) ? "unlocked" : "locked";
  }

  /** Dates only for open quests */
  const datesOf = (q: Quest) => (q.completedAt ? [] : dateParts(q, session.today, t));

  const options = (campaign: string, q?: Quest) =>
    predecessorOptions(campaign, view.quests, q).map((p) => ({ id: p.id, title: p.title, external: p.campaign === null }));
</script>

<nav><BackLink /></nav>
<h1>{t("campaign.heading")}</h1>

{#if formMode === "new"}
  <CampaignForm submitLabel={t("campaign.create")} onsubmit={saveCampaign} oncancel={() => (formMode = null)} />
{:else}
  <div class="picker">
    {#if campaigns.length > 0}
      <select aria-label={t("campaign.select")} value={selected?.id} onchange={(e) => (selectedId = e.currentTarget.value)}>
        {#each campaigns as c (c.id)}
          <option value={c.id}>
            {c.title}{campaignStatus(c.id, view.quests) === "completed" ? ` (${t("campaign.completed")})` : ""}
          </option>
        {/each}
      </select>
    {/if}
    <button class="secondary" disabled={limitReached} onclick={() => (formMode = "new")}>{t("campaign.new")}</button>
  </div>
  {#if limitReached}
    <p class="hint">{t("campaign.limitReached")}</p>
  {/if}
  {#if campaigns.length === 0}
    <p class="hint">{t("campaign.empty")}</p>
  {/if}
{/if}

{#if selected && formMode !== "new"}
  {#if formMode === "edit"}
    <CampaignForm
      initial={{ title: selected.title, color: selected.color, reward: selected.reward, skygate: view.profile.skygate === selected.id }}
      submitLabel={t("quest.save")}
      onsubmit={saveCampaign}
      oncancel={() => (formMode = null)}
    />
  {:else}
    <section class="card head">
      <div class="title-line">
        <h2><CampaignMarker campaign={selected} />{selected.title}</h2>
        <span class="actions">
          <IconButton label={t("campaign.edit")} onclick={() => (formMode = "edit")}><Icon name="pencil" /></IconButton>
          <IconButton kind="danger" label={t("campaign.delete")} onclick={() => (confirmDelete = true)}><Icon name="trash" /></IconButton>
        </span>
      </div>
      <div class="meta">{t("campaign.progress", { done: doneCount, total: quests.length })}</div>
      {#if selected.reward}
        {#if rewardPending(selected, view.quests)}
          <div class="reward pending">
            <span>{t("campaign.rewardPending", { reward: selected.reward })}</span>
            <button onclick={() => act((s) => s.claimCampaignReward(selected!.id))}>{t("campaign.rewardClaim")}</button>
          </div>
        {:else if selected.rewardClaimedAt}
          <div class="reward claimed"><Icon name="check" /> {t("campaign.rewardClaimed", { reward: selected.reward })}</div>
        {:else}
          <div class="reward">{t("campaign.reward", { reward: selected.reward })}</div>
        {/if}
      {/if}
      {#if confirmDelete}
        <div class="confirm" role="alert">
          <span>{t("campaign.deleteConfirm")}</span>
          <button class="danger" onclick={deleteSelected}>{t("campaign.deleteYes")}</button>
          <button class="secondary" onclick={() => (confirmDelete = false)}>{t("quest.cancel")}</button>
        </div>
      {/if}
    </section>
  {/if}

  <h3 class="quests-heading">
    {t("quest.openHeading")}
    <a class="icon-link add" href={resolve(`/quests/new?campaign=${encodeURIComponent(selected.id)}`)} aria-label={t("campaign.newQuest")} title={t("campaign.newQuest")}><Icon name="plus" /></a>
  </h3>

  {#if quests.length === 0}
    <p class="hint">{t("campaign.noQuests")}</p>
  {/if}
  <ul class="entries">
    {#each quests as q (q.id)}
      <EntryItem editing={editingQuest === q.id} muted={status(q) === "locked"} struck={status(q) === "done"}>
        {#snippet editor()}
          <QuestForm
            initial={{ title: q.title, difficulty: q.difficulty, attribute: q.attribute, due: q.due, scheduled: q.scheduled }}
            dates
            campaign={selected.id}
            afterOptions={(c) => options(c, q)}
            initialAfter={q.after}
            submitLabel={t("quest.save")}
            onsubmit={async ({ after, campaign, ...fields }) => {
              await act(async (s) => {
                await s.update(q.id, fields);
                await s.setPredecessor(q.id, after ?? null);
              });
              editingQuest = null;
            }}
            oncancel={() => (editingQuest = null)}
          />
        {/snippet}
        {#snippet name()}
          {#if status(q) === "locked"}<span class="lock" role="img" aria-label={t("campaign.locked")} title={t("campaign.locked")}><Icon name="lock" /></span>{/if}{q.title}
        {/snippet}
        {#snippet actions()}
          {#if status(q) !== "done"}
            <IconButton label={t("quest.edit")} onclick={() => (editingQuest = q.id)}><Icon name="pencil" /></IconButton>
            {#if status(q) === "unlocked"}
              <DoneButton label={t("quest.complete")} onclick={() => act((s) => s.complete(q.id))} />
            {/if}
            <IconButton kind="danger" label={t("quest.delete")} onclick={() => act((s) => s.delete(q.id))}><Icon name="trash" /></IconButton>
          {/if}
        {/snippet}
        {#snippet meta()}
          {t(`campaign.${status(q) === "done" ? "questDone" : status(q)}` as MessageKey)} · {t(`difficulty.${q.difficulty}` as MessageKey)} · {t(`attribute.${q.attribute}` as MessageKey)}
          {#if q.after && view.quests.get(q.after)}{" · "}{t("campaign.after", { title: titleOf(q.after) })}{/if}
          {#each datesOf(q) as part, i (i)}
            {" · "}<span class={{ overdue: part.overdue }}>{part.text}{#if part.overdue}<span class="visually-hidden">{t("quest.overdue")}</span>{/if}</span>
          {/each}
        {/snippet}
      </EntryItem>
    {/each}
  </ul>
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .picker {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    margin: 1rem 0;
  }

  .picker select {
    flex: 1;
    min-width: 0;
  }

  .head h2 {
    margin: 0;
    font-size: 1.25rem;
    overflow-wrap: anywhere;
  }

  .title-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .actions {
    display: flex;
    gap: 0.35rem;
  }

  .reward {
    margin-top: 0.4rem;
  }

  .reward.pending {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    font-weight: 600;
    color: var(--ok);
  }

  .reward.claimed {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    color: var(--text-muted);
  }

  .confirm {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .quests-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 1.25rem 0 0.25rem;
  }

  .add {
    color: var(--icon);
  }

  .confirm .danger {
    color: var(--danger);
    border-color: var(--danger);
  }

  .lock {
    display: inline-flex;
    vertical-align: -0.1em;
    margin-right: 0.3rem;
  }

  .overdue {
    color: var(--danger);
    font-weight: 600;
  }
</style>
