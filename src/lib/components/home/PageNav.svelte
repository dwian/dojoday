<script lang="ts">
  // Top bar of the main page and of "Today": sync status, switch to the other page, trash, help,
  // settings.
  import { resolve } from "$app/paths";
  import { openHelp } from "../../app/help";
  import { session } from "../../app/session.svelte";
  import Icon from "../Icon.svelte";
  import SyncIcon from "../SyncIcon.svelte";

  let { current }: { current: "main" | "today" } = $props();

  const t = $derived(session.t);
  // svelte-ignore state_referenced_locally
  session.home = current === "main" ? "/" : "/today";
</script>

<nav>
  <SyncIcon />
  {#if current === "main"}
    <a class="icon-link" href={resolve("/today")} aria-label={t("nav.today")} title={t("nav.today")}><Icon name="sun" /></a>
  {:else}
    <a class="icon-link" href={resolve("/")} aria-label={t("nav.main")} title={t("nav.main")}><Icon name="home" /></a>
  {/if}
  <a class="icon-link" href={resolve("/trash")} aria-label={t("nav.trash")} title={t("nav.trash")}><Icon name="trash" /></a>
  <button class="icon-button" onclick={() => openHelp(session.locale)} aria-label={t("nav.help")} title={t("nav.help")}><Icon name="help" /></button>
  <a class="icon-link" href={resolve("/settings")} aria-label={t("nav.settings")} title={t("nav.settings")}><Icon name="gear" /></a>
</nav>

<style>
  nav {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 0.75rem;
  }
</style>
