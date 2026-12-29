<script lang="ts">
  // The five attributes with level and progress to the next level, shown on the character card.
  import { session } from "../app/session.svelte";
  import { ATTRIBUTES, type Attribute } from "../domain/events";
  import { MAX_ATTRIBUTE_GAP, attributeLevel, attributeXpForLevel, lockedAttributes, lowestAttributes } from "../domain/xp";
  import { joinList } from "../i18n/list";
  import type { MessageKey } from "../i18n/de";
  import Icon from "./Icon.svelte";

  let { attributeXp }: { attributeXp: Readonly<Record<Attribute, number>> } = $props();

  const t = $derived(session.t);
  const locked = $derived(lockedAttributes(attributeXp));
  const lowest = $derived(lowestAttributes(attributeXp));
  const lockedText = $derived(
    t("character.attributeLocked", {
      gap: MAX_ATTRIBUTE_GAP,
      attributes: joinList(lowest.map((a) => t(`attribute.${a}` as MessageKey)), session.locale),
      count: lowest.length,
    }),
  );

  const rows = $derived(
    ATTRIBUTES.map((a) => {
      const xp = attributeXp[a];
      const level = attributeLevel(xp);
      const start = attributeXpForLevel(level);
      const next = attributeXpForLevel(level + 1);
      return {
        attribute: a,
        level,
        inLevel: xp - start,
        needed: next - start,
        locked: locked.includes(a),
      };
    }),
  );
</script>

<h3>{t("character.attributesHeading")}</h3>
<ul class="attributes">
  {#each rows as r (r.attribute)}
    <li>
      <span class="name">
        {t(`attribute.${r.attribute}` as MessageKey)}
        {#if r.locked}
          <span class="lock" role="img" aria-label={lockedText} title={lockedText}><Icon name="lock" /></span>
        {/if}
      </span>
      <span class="level">{t("character.attributeLevel", { level: r.level })}</span>
      <!-- <progress> is native; screen readers announce the value. -->
      <progress
        style="accent-color: var(--attr-{r.attribute})"
        max={r.needed}
        value={r.inLevel}
        aria-label={t("character.attributeProgress", { xp: r.inLevel, next: r.needed, level: r.level + 1 })}
        title={t("character.attributeProgress", { xp: r.inLevel, next: r.needed, level: r.level + 1 })}
      ></progress>
    </li>
  {/each}
</ul>

<style>
  h3 {
    font-size: 1rem;
    margin: 1rem 0 0.5rem;
  }

  .attributes {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.35rem;
  }

  li {
    display: grid;
    grid-template-columns: 6.5rem 4.5rem 1fr;
    align-items: center;
    gap: 0.5rem;
  }

  .level {
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .name {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  .lock {
    display: inline-flex;
    color: var(--danger);
  }

  progress {
    width: 100%;
    height: 0.6rem;
    accent-color: var(--progress);
  }

</style>
