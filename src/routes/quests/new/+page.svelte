<script lang="ts">
  import { resolve } from "$app/paths";
  // New quest, optionally in a campaign or recurring. With `?campaign=<id>` the campaign is
  // preselected and saving returns to the campaign page.
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { session } from "../../../lib/app/session.svelte";
  import QuestForm, { type Repeat } from "../../../lib/components/QuestForm.svelte";
  import { campaignStatus, defaultPredecessor, predecessorOptions } from "../../../lib/domain/campaigns";
  import type { QuestFields } from "../../../lib/domain/events";

  const t = $derived(session.t);
  const view = $derived(session.view!);
  let error = $state("");

  const preset = page.url.searchParams.get("campaign");
  const back = preset ? resolve(`/campaigns?c=${encodeURIComponent(preset)}`) : resolve(session.home);

  /** Campaigns to choose from (not deleted, not completed) */
  const campaignChoices = $derived(
    [...view.campaigns.values()]
      .filter((c) => !c.deleted && campaignStatus(c, view.quests) !== "completed")
      .map((c) => ({ id: c.id, title: c.title })),
  );
  const afterOptions = (campaign: string) =>
    predecessorOptions(campaign, view.quests).map((p) => ({ id: p.id, title: p.title, external: p.campaign === null }));

  async function save({ repeat, campaign, after, ...fields }: QuestFields & { repeat?: Repeat; campaign?: string | null; after?: string | null }) {
    error = await session.act((s) =>
      campaign
        ? s.createCampaignQuest(campaign, fields, after ?? null)
        : repeat && fields.due
          ? s.createRecurring({
              title: fields.title,
              difficulty: fields.difficulty,
              attribute: fields.attribute,
              ...repeat,
              start: fields.due,
            })
          : s.create(fields),
    );
    if (!error) await goto(campaign ? resolve(`/campaigns?c=${encodeURIComponent(campaign)}`) : back);
  }
</script>

<h1>{t("quest.newHeading")}</h1>

<QuestForm
  stacked
  autofocus
  dates
  repeatable
  {campaignChoices}
  campaign={preset && view.campaigns.get(preset) ? preset : null}
  {afterOptions}
  defaultAfter={(c) => defaultPredecessor(c, view.quests)}
  submitLabel={t("quest.add")}
  onsubmit={save}
  oncancel={() => goto(back)}
/>

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}
