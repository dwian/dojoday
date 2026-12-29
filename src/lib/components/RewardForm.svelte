<script lang="ts" module>
  import type { Attribute } from "../domain/events";
  import type { RewardTarget } from "../domain/rewards";

  export interface RewardInput {
    title: string;
    target: RewardTarget;
    attribute?: Attribute;
    campaign?: string;
    level: number;
    every: number | null;
  }
</script>

<script lang="ts">
  // Form for new and edited rewards: title, target (character, attribute or campaign, fixed after
  // creation), level and optional recurrence for character and attribute.
  import { session } from "../app/session.svelte";
  import { ATTRIBUTES } from "../domain/events";
  import { MAX_REWARD_LEVEL, rewardLevel } from "../domain/rewards";
  import type { MessageKey } from "../i18n/de";
  import Icon from "./Icon.svelte";

  interface Props {
    /** Initial values; with them the target can no longer change, unless `newEntry` is set. */
    initial?: RewardInput;
    /** Creating a reward with preset values (target still selectable) */
    newEntry?: boolean;
    /** Campaigns offered as target */
    campaigns: { id: string; title: string }[];
    submitLabel: string;
    onsubmit: (fields: RewardInput) => void | Promise<void>;
    oncancel: () => void;
  }

  let { initial, newEntry = false, campaigns, submitLabel, onsubmit, oncancel }: Props = $props();

  const t = $derived(session.t);
  const uid = $props.id();

  /** Target as one select value: "character", "attribute:<code>" or "campaign:<id>" */
  const encode = (r: Pick<RewardInput, "target" | "attribute" | "campaign">) =>
    r.target === "attribute" ? `attribute:${r.attribute}` : r.target === "campaign" ? `campaign:${r.campaign}` : "character";

  // Take the initial values once
  // svelte-ignore state_referenced_locally
  let title = $state(initial?.title ?? "");
  // svelte-ignore state_referenced_locally
  let target = $state(initial ? encode(initial) : "character");
  // svelte-ignore state_referenced_locally
  let level = $state<number>(initial?.level ?? 1);
  // svelte-ignore state_referenced_locally
  let repeat = $state(initial?.every != null);
  // svelte-ignore state_referenced_locally
  let every = $state<number>(initial?.every ?? 1);

  const isCampaign = $derived(target.startsWith("campaign:"));
  const levelValid = $derived(isCampaign || (rewardLevel(level) !== null && (!repeat || rewardLevel(every) !== null)));

  async function submit(event: Event) {
    event.preventDefault();
    if (!title.trim() || !levelValid) return;
    const [kind, value] = target.split(":") as [RewardTarget, string | undefined];
    await onsubmit({
      title: title.trim(),
      target: kind,
      ...(kind === "attribute" ? { attribute: value as Attribute } : {}),
      ...(kind === "campaign" ? { campaign: value } : {}),
      level: Math.trunc(level),
      every: repeat ? Math.trunc(every) : null,
    });
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === "Escape") oncancel();
  }
</script>

<form class="form-grid" novalidate onsubmit={submit}>
  <label class="form-label" for="{uid}-title">{t("reward.titleLabel")}</label>
  <div class="control">
    <!-- svelte-ignore a11y_autofocus -->
    <input id="{uid}-title" placeholder={t("reward.titlePlaceholder")} autofocus onkeydown={keydown} bind:value={title} />
  </div>

  <label class="form-label" for="{uid}-target">{t("reward.targetLabel")}</label>
  <div class="control">
    <select id="{uid}-target" disabled={!!initial && !newEntry} onkeydown={keydown} bind:value={target}>
      <option value="character">{t("reward.target.character")}</option>
      <optgroup label={t("reward.target.attribute")}>
        {#each ATTRIBUTES as a (a)}
          <option value="attribute:{a}">{t(`attribute.${a}` as MessageKey)}</option>
        {/each}
      </optgroup>
      {#if campaigns.length > 0}
        <optgroup label={t("reward.target.campaign")}>
          {#each campaigns as c (c.id)}
            <option value="campaign:{c.id}">{c.title}</option>
          {/each}
        </optgroup>
      {/if}
    </select>
  </div>

  {#if !isCampaign}
    <label class="form-label" for="{uid}-level">{t("reward.levelLabel")}</label>
    <div class="control">
      <input id="{uid}-level" class="narrow" type="number" min="1" max={MAX_REWARD_LEVEL} inputmode="numeric" onkeydown={keydown} bind:value={level} />
    </div>
    <label class="form-label" for="{uid}-repeat">{t("reward.repeatLabel")}</label>
    <div class="control">
      <input id="{uid}-repeat" type="checkbox" bind:checked={repeat} />
    </div>
    {#if repeat}
      <label class="form-label" for="{uid}-every">{t("reward.everyLabel")}</label>
      <div class="control">
        <input id="{uid}-every" class="narrow" type="number" min="1" max={MAX_REWARD_LEVEL} inputmode="numeric" onkeydown={keydown} bind:value={every} />
      </div>
    {/if}
    {#if !levelValid}
      <p class="form-hint error" role="alert">{t("reward.levelInvalid", { max: MAX_REWARD_LEVEL })}</p>
    {/if}
  {:else}
    <p class="form-hint">{t("reward.campaignHint")}</p>
  {/if}

  <div class="form-actions">
    <button class="icon ok" type="submit" aria-label={submitLabel} title={submitLabel}><Icon name="check" /></button>
    <button class="icon cancel" type="button" aria-label={t("quest.cancel")} title={t("quest.cancel")} onclick={oncancel}>
      <Icon name="close" />
    </button>
  </div>
</form>

<style>
  .ok {
    color: var(--ok);
  }

  .cancel {
    color: var(--text-muted);
  }
</style>
