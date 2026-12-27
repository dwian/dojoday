<script lang="ts">
  // Licenses: DojoDay's own license and the texts of all bundled libraries. The file is written
  // by the build (bundledLicenses in scripts/licenses.mjs) and is missing in development.
  import { resolve } from "$app/paths";
  import { session } from "../../lib/app/session.svelte";

  const t = $derived(session.t);
  let text = $state<string | null>(null);
  let missing = $state(false);

  $effect(() => {
    fetch("/third-party-licenses.txt")
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((s) => (text = s))
      .catch(() => (missing = true));
  });
</script>

<nav>
  <a href={resolve("/settings")}>← {t("nav.back")}</a>
</nav>
<h1>{t("licenses.heading")}</h1>
<p>{t("licenses.app")}</p>
<p>{t("licenses.thirdParty")}</p>

{#if text}
  <pre>{text}</pre>
{:else if missing}
  <p class="hint">{t("licenses.missing")}</p>
{/if}

<style>
  pre {
    font-size: 0.75rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
