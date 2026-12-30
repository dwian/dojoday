<script lang="ts">
  // Rewards (docs/de/Funktionen/Belohnungen.md): ready ones first with "claimed", then those still
  // to be earned, then those claimed for good. With `?campaign=<id>` (after activating a
  // campaign) the form opens with that campaign as target; choosing a reward is optional.
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { session, type UserAction } from "../../lib/app/session.svelte";
  import BackLink from "../../lib/components/BackLink.svelte";
  import EntryItem from "../../lib/components/EntryItem.svelte";
  import Icon from "../../lib/components/Icon.svelte";
  import IconButton from "../../lib/components/IconButton.svelte";
  import RewardForm, { type RewardInput } from "../../lib/components/RewardForm.svelte";
  import { campaignStatus } from "../../lib/domain/campaigns";
  import { rewardStatus, type Reward, type RewardStatus } from "../../lib/domain/rewards";
  import type { MessageKey } from "../../lib/i18n/de";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  let error = $state("");

  async function act(action: UserAction) {
    error = await session.act(action);
  }

  /** Campaign just activated, offered as target */
  const offered = page.url.searchParams.get("campaign");
  const offeredCampaign = $derived(offered ? view.campaigns.get(offered) : undefined);

  let formOpen = $state(!!offered);
  let editingId = $state<string | null>(null);

  /** Campaigns that can still get a reward: not deleted, not completed */
  const campaigns = $derived(
    [...view.campaigns.values()]
      .filter((c) => !c.deleted && campaignStatus(c, view.quests) !== "completed")
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((c) => ({ id: c.id, title: c.title })),
  );

  const entries = $derived(
    [...view.rewards.values()]
      .filter((r) => !r.deleted)
      .map((r) => ({ r, s: rewardStatus(r, view) }))
      .filter(({ s }) => s.state !== "gone")
      .sort((a, b) => (a.r.id < b.r.id ? -1 : 1)),
  );
  const ready = $derived(entries.filter(({ s }) => s.state === "ready"));
  const waiting = $derived(entries.filter(({ s }) => s.state === "waiting" || s.state === "locked"));
  const claimed = $derived(entries.filter(({ s }) => s.state === "claimed"));

  function closeForm() {
    formOpen = false;
    // Coming from the campaign page: back there
    if (offered) goto(resolve(`/campaigns?c=${encodeURIComponent(offered)}`));
  }

  async function create(fields: RewardInput) {
    await act((s) => s.createReward(fields));
    if (!error) closeForm();
  }

  function condition(r: Reward): string {
    if (r.target === "campaign") {
      return t("reward.condition.campaign", { title: view.campaigns.get(r.campaign!)?.title ?? "" });
    }
    const base =
      r.target === "attribute"
        ? t("reward.condition.attribute", { attribute: t(`attribute.${r.attribute}` as MessageKey), level: r.level })
        : t("reward.condition.character", { level: r.level });
    return r.every ? `${base}, ${t("reward.condition.every", { every: r.every })}` : base;
  }

  function statusText(r: Reward, s: RewardStatus): string {
    if (s.state === "locked") return t("reward.locked");
    if (s.state === "waiting") {
      if (s.levelsLeft !== null) return t("reward.levelsLeft", { count: s.levelsLeft });
      const c = view.campaigns.get(r.campaign!);
      return c && !c.active ? t("reward.campaignPlanned") : t("reward.campaignRunning");
    }
    if (s.state === "claimed") return t("reward.claimedOnce");
    return r.claims > 0 ? t("reward.claimedTimes", { count: r.claims }) : "";
  }

  /** Campaign choices for editing: also the reward's own campaign, even if completed */
  const campaignsFor = (r: Reward) => {
    const own = r.campaign ? view.campaigns.get(r.campaign) : undefined;
    return own && !campaigns.some((c) => c.id === own.id) ? [...campaigns, { id: own.id, title: own.title }] : campaigns;
  };

  const inputOf = (r: Reward): RewardInput => ({
    title: r.title,
    target: r.target,
    ...(r.attribute ? { attribute: r.attribute } : {}),
    ...(r.campaign ? { campaign: r.campaign } : {}),
    level: r.level,
    every: r.every,
  });
</script>

<nav><BackLink /></nav>
<h1>{t("reward.heading")}</h1>

{#if session.rewardsLocked}
  <section class="card lock" role="alert">
    <h2>{t("reward.lockedHeading")}</h2>
    <p>{t("reward.lockedText")}</p>
    <a href={resolve("/today?campfire=1")}>{t("reward.lockedLink")}</a>
  </section>
{/if}

<!-- Greyed out and not operable while locked -->
<div class={{ locked: session.rewardsLocked }} inert={session.rewardsLocked}>

{#if formOpen}
  {#if offeredCampaign}
    <p class="hint">{t("reward.campaignOffer", { title: offeredCampaign.title })}</p>
  {/if}
  <RewardForm
    initial={offeredCampaign ? { title: "", target: "campaign", campaign: offeredCampaign.id, level: 1, every: null } : undefined}
    newEntry
    {campaigns}
    submitLabel={t("reward.add")}
    onsubmit={create}
    oncancel={closeForm}
  />
{:else}
  <div class="row"><button class="secondary" onclick={() => (formOpen = true)}>{t("reward.new")}</button></div>
{/if}

{#if entries.length === 0 && !formOpen}
  <p class="hint">{t("reward.empty")}</p>
{/if}

{#snippet list(items: { r: Reward; s: RewardStatus }[])}
  <ul class="entries">
    {#each items as { r, s } (r.id)}
      <EntryItem editing={editingId === r.id} muted={s.state !== "ready"}>
        {#snippet editor()}
          <RewardForm
            initial={inputOf(r)}
            campaigns={campaignsFor(r)}
            submitLabel={t("quest.save")}
            onsubmit={async (fields) => {
              await act((x) => x.updateReward(r.id, fields));
              editingId = null;
            }}
            oncancel={() => (editingId = null)}
          />
        {/snippet}
        {#snippet name()}{r.title}{/snippet}
        {#snippet actions()}
          {#if s.state === "ready"}
            <button class="small" onclick={() => act((x) => x.claimReward(r.id))}>{t("reward.claim")}</button>
          {/if}
          {#if s.state !== "claimed"}
            <IconButton label={t("reward.edit")} onclick={() => (editingId = r.id)}><Icon name="pencil" /></IconButton>
          {/if}
          <IconButton kind="danger" label={t("reward.delete")} onclick={() => act((x) => x.deleteReward(r.id))}><Icon name="trash" /></IconButton>
        {/snippet}
        {#snippet meta()}
          {condition(r)}{#if statusText(r, s)}{" · "}{statusText(r, s)}{/if}
        {/snippet}
      </EntryItem>
    {/each}
  </ul>
{/snippet}

{#if ready.length > 0}
  <h2>{t("reward.readyHeading")}</h2>
  {@render list(ready)}
{/if}
{#if waiting.length > 0}
  <h2>{t("reward.waitingHeading")}</h2>
  {@render list(waiting)}
{/if}
{#if claimed.length > 0}
  <h2>{t("reward.claimedHeading")}</h2>
  {@render list(claimed)}
{/if}

</div>

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .lock {
    border: 2px solid var(--warn);
    margin-bottom: 1rem;
  }

  .lock h2 {
    margin-top: 0;
  }

  .locked {
    opacity: 0.45;
    filter: grayscale(1);
  }

  button.small {
    padding: 0.2em 0.8em;
    font-size: 0.9rem;
  }
</style>
