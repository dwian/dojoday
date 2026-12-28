<script lang="ts">
  // Arrow back to the page the user came from: the main page or "Today" unless `to` is given.
  import { resolve } from "$app/paths";
  import { session } from "../app/session.svelte";
  import Icon from "./Icon.svelte";

  let { to }: { to?: "/settings" } = $props();

  const t = $derived(session.t);
</script>

<a class="icon-link back" href={resolve(to ?? session.home)} aria-label={t("nav.back")} title={t("nav.back")}><Icon name="arrowLeft" /></a>

<style>
  .back {
    margin-left: -0.45em;
  }
</style>
