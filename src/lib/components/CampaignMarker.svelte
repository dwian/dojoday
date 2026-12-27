<script lang="ts">
  // Marker in front of a campaign quest: a crown for the skygate campaign, otherwise a dot in the
  // campaign color.
  import { session } from "../app/session.svelte";
  import type { Campaign } from "../domain/campaigns";
  import Icon from "./Icon.svelte";

  interface Props {
    campaign: Campaign;
  }
  let { campaign }: Props = $props();

  const t = $derived(session.t);
  const skygate = $derived(session.view?.profile.skygate === campaign.id);
  const label = $derived(t("campaign.marker", { title: campaign.title }));
</script>

{#if skygate}
  <span class="crown" role="img" aria-label={label} title={label}><Icon name="crown" /></span>
{:else}
  <span class="dot" role="img" aria-label={label} title={label} style:background-color="var(--campaign-{campaign.color})"></span>
{/if}

<style>
  .crown {
    display: inline-flex;
    vertical-align: -0.1em;
    color: var(--crown);
    margin-right: 0.3rem;
  }

  .dot {
    display: inline-block;
    width: 0.6em;
    height: 0.6em;
    border-radius: 50%;
    margin-right: 0.4rem;
    vertical-align: 0.08em;
  }
</style>
