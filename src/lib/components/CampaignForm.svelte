<script lang="ts">
  // Form for new and edited campaigns on the campaign page: title, color, reward, skygate.
  import { session } from "../app/session.svelte";
  import { CAMPAIGN_COLORS, type CampaignColor, type CampaignFields } from "../domain/events";
  import type { MessageKey } from "../i18n/de";
  import Icon from "./Icon.svelte";

  interface Props {
    initial?: CampaignFields & { skygate: boolean };
    submitLabel: string;
    onsubmit: (fields: CampaignFields & { skygate: boolean }) => void | Promise<void>;
    oncancel: () => void;
  }
  let { initial, submitLabel, onsubmit, oncancel }: Props = $props();

  const t = $derived(session.t);

  // Take the initial values once
  // svelte-ignore state_referenced_locally
  let title = $state(initial?.title ?? "");
  // svelte-ignore state_referenced_locally
  let color: CampaignColor = $state(initial?.color ?? "blue");
  // svelte-ignore state_referenced_locally
  let reward = $state(initial?.reward ?? "");
  // svelte-ignore state_referenced_locally
  let skygate = $state(initial?.skygate ?? false);

  async function submit(event: Event) {
    event.preventDefault();
    if (!title.trim()) return;
    await onsubmit({ title: title.trim(), color, reward: reward.trim(), skygate });
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === "Escape") oncancel();
  }
</script>

<form class="campaign-form" onsubmit={submit}>
  <div class="top">
    <!-- svelte-ignore a11y_autofocus -->
    <input
      class="title"
      placeholder={t("campaign.titlePlaceholder")}
      aria-label={t("campaign.titleLabel")}
      autofocus
      onkeydown={keydown}
      bind:value={title}
    />
    <button class="icon ok" type="submit" aria-label={submitLabel} title={submitLabel}><Icon name="check" /></button>
    <button class="icon cancel" type="button" aria-label={t("quest.cancel")} title={t("quest.cancel")} onclick={oncancel}>
      <Icon name="close" />
    </button>
  </div>
  <fieldset class="colors">
    <legend class="label">{t("campaign.colorLabel")}</legend>
    {#each CAMPAIGN_COLORS as c (c)}
      <label class="swatch" title={t(`campaign.color.${c}` as MessageKey)}>
        <input type="radio" name="color" value={c} aria-label={t(`campaign.color.${c}` as MessageKey)} bind:group={color} />
        <span class="dot" style:background-color="var(--campaign-{c})"></span>
      </label>
    {/each}
  </fieldset>
  <input
    placeholder={t("campaign.rewardPlaceholder")}
    aria-label={t("campaign.rewardLabel")}
    onkeydown={keydown}
    bind:value={reward}
  />
  <label class="skygate">
    <input type="checkbox" bind:checked={skygate} />
    {t("campaign.skygate")}
  </label>
  <p class="hint">{t("campaign.skygateHint")}</p>
</form>

<style>
  .campaign-form {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin: 1rem 0;
  }

  .top {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }

  .title {
    flex: 1;
    min-width: 0;
  }

  .colors {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    border: none;
    margin: 0;
    padding: 0;
  }

  .label {
    color: var(--text-muted);
    font-size: 0.9rem;
    margin-right: 0.3rem;
    padding: 0;
    float: left;
  }

  .swatch {
    position: relative;
    display: inline-flex;
    cursor: pointer;
  }

  /* Radio input hidden but keyboard accessible; the dot shows the selection. */
  .swatch input {
    position: absolute;
    opacity: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    cursor: pointer;
  }

  .dot {
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    border: 3px solid transparent;
    box-sizing: border-box;
  }

  .swatch input:checked + .dot {
    border-color: var(--text);
  }

  .swatch input:focus-visible + .dot {
    outline: 2px solid var(--link);
    outline-offset: 2px;
  }

  .skygate {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  .hint {
    margin: 0;
  }


  .ok {
    color: var(--ok);
  }

  .cancel {
    color: var(--text-muted);
  }
</style>
