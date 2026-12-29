<script lang="ts">
  // Character card on the start page: title, level and XP, skygate campaign and attributes.
  import { resolve } from "$app/paths";
  import { session } from "../../app/session.svelte";
  import { readyRewards } from "../../domain/rewards";
  import { levelFromXp, levelTitleKey, xpToNextLevel } from "../../domain/xp";
  import type { MessageKey } from "../../i18n/de";
  import AttributeList from "../AttributeList.svelte";
  import Icon from "../Icon.svelte";

  const t = $derived(session.t);
  const view = $derived(session.view!);

  /** Line "n XP to level x" shown (toggled by tapping the info icon) */
  let showToNext = $state(false);

  const totalXp = $derived(view.totalXp);
  const level = $derived(levelFromXp(totalXp));
  const toNextText = $derived(t("character.toNext", { xp: xpToNextLevel(totalXp), level: level + 1 }));
  const levelTitle = $derived.by(() => {
    const { key, dan } = levelTitleKey(level);
    return t(key as MessageKey, { dan: dan ?? 0 });
  });
  const ready = $derived(session.rewardsLocked ? 0 : readyRewards(view.rewards, view).length);
  const rewardsLabel = $derived(ready > 0 ? t("reward.readyCount", { count: ready }) : t("reward.link"));

  /** Skygate campaign (not deleted) */
  const skygate = $derived.by(() => {
    const c = view.profile.skygate ? view.campaigns.get(view.profile.skygate) : undefined;
    return c && !c.deleted ? c : undefined;
  });
</script>

<header class="card display-font">
  <div class="title-row">
    <div class="title">{levelTitle}</div>
    <a class={["icon-link", "rewards", { ready: ready > 0 }]} href={resolve("/rewards")} aria-label={rewardsLabel} title={rewardsLabel}>
      <Icon name="trophy" />{#if ready > 0}{ready}{/if}
    </a>
  </div>
  <div class="xp-line">
    {t("character.level", { level })} · {t("character.xp", { xp: totalXp })}
    <!-- Desktop: tooltip on hover; phone: tapping toggles the line. -->
    <button class="info" aria-expanded={showToNext} aria-label={toNextText} title={toNextText} onclick={() => (showToNext = !showToNext)}>
      <Icon name="info" />
    </button>
  </div>
  {#if showToNext}
    <div class="hint">{toNextText}</div>
  {/if}
  {#if skygate}
    <a class="skygate" href={resolve(`/campaigns?c=${skygate.id}`)} title={t("campaign.skygate")}><Icon name="crown" />{skygate.title}</a>
  {/if}
  <AttributeList attributeXp={view.attributeXp} />
</header>

<style>
  .title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;
  }

  /* Rewards: muted, in the crown color with the number once one is ready */
  .rewards {
    gap: 0.15rem;
    color: var(--text-muted);
  }

  .rewards.ready {
    color: var(--crown);
    font-weight: 600;
  }

  .title {
    font-size: 1.4rem;
    font-weight: 600;
  }

  .xp-line {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .info {
    display: inline-flex;
    padding: 0.15rem;
    border: none;
    background: transparent;
    color: var(--text-muted);
  }

  .skygate {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    margin-top: 0.25rem;
    color: inherit;
    text-decoration: none;
    font-weight: 600;
  }

  .skygate :global(svg) {
    color: var(--crown);
  }
</style>
