<script lang="ts">
  // Backup notices on the start page: the prompt when the automatic backup could not reach its
  // target, and a lasting hint while no backup is set up or the automatic backup is off.
  import { resolve } from "$app/paths";
  import { session } from "../../app/session.svelte";

  const t = $derived(session.t);
  const backup = $derived(session.backup);
  const settings = resolve("/settings") + "#backup";
</script>

{#if backup?.unreachable}
  <div class="notice" role="alert">
    <p>{t("backup.unreachable")}</p>
    <div class="row">
      <button disabled={backup.running} onclick={() => backup.backupNow(true)}>
        {backup.running ? t("sync.working") : t("backup.retry")}
      </button>
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- settings already comes from resolve() -->
      <a href={settings}>{t("backup.changeTarget")}</a>
      <button class="secondary" onclick={() => backup.postpone()}>{t("backup.later")}</button>
    </div>
  </div>
{:else if backup && !backup.configured}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- settings already comes from resolve() -->
  <p class="notice">{t("backup.notConfiguredNotice")} <a href={settings}>{t("backup.setUpLink")}</a></p>
{:else if backup && !backup.auto}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- settings already comes from resolve() -->
  <p class="notice">{t("backup.autoOffNotice")} <a href={settings}>{t("backup.heading")}</a></p>
{/if}

<style>
  .notice .row {
    margin: 0.5rem 0 0;
  }

  .notice p {
    margin: 0;
  }
</style>
