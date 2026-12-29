<script lang="ts">
  // Lock shown on quests and rituals whose attribute is locked by the attribute balance. The
  // tooltip names the attributes that have to catch up.
  import { session } from "../app/session.svelte";
  import type { Attribute } from "../domain/events";
  import { lockedAttributes, lowestAttributes } from "../domain/xp";
  import type { MessageKey } from "../i18n/de";
  import { joinList } from "../i18n/list";
  import Icon from "./Icon.svelte";

  let { attribute }: { attribute: Attribute } = $props();

  const t = $derived(session.t);
  const xp = $derived(session.view!.attributeXp);
  const locked = $derived(lockedAttributes(xp).includes(attribute));
  const hint = $derived.by(() => {
    if (!locked) return "";
    const lowest = lowestAttributes(xp);
    return t("quest.lockedHint", {
      attributes: joinList(lowest.map((a) => t(`attribute.${a}` as MessageKey)), session.locale),
      count: lowest.length,
    });
  });
</script>

{#if locked}
  <span class="locked" role="img" aria-label={hint} title={hint}><Icon name="lock" /></span>
{/if}

<style>
  .locked {
    display: inline-flex;
    vertical-align: -0.15em;
    color: var(--danger);
  }
</style>
