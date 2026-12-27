<script lang="ts">
  // Sync status icon on the start page: green = synced, yellow = local changes not uploaded,
  // red = error, grey and crossed out = sync not set up.
  import { session } from "../app/session.svelte";
  import { syncErrorText } from "../sync/errorText";

  const t = $derived(session.t);
  const sync = $derived(session.sync);
  const uid = $props.id();

  const state = $derived.by(() => {
    if (!sync) return "off";
    if (sync.error) return "error";
    if (!sync.configured) return "off";
    if (sync.pending) return "pending";
    return "ok";
  });

  const label = $derived.by(() => {
    switch (state) {
      case "error":
        return t("sync.icon.error", { message: sync?.error ? syncErrorText(sync.error, t) : "" });
      case "pending":
        return t("sync.icon.pending");
      case "ok":
        return t("sync.icon.ok");
      default:
        return t("sync.icon.off");
    }
  });
</script>

<span class="sync {state}" role="img" aria-label={label} title={label}>
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    {#if state === "off"}
      <!-- Gap around the stroke, independent of the background color -->
      <mask id="{uid}-gap">
        <rect width="24" height="24" fill="white" />
        <line x1="3" y1="3" x2="21" y2="21" stroke="black" stroke-width="4" />
      </mask>
    {/if}
    <path
      d="M7 19a5 5 0 0 1-.9-9.92A6.5 6.5 0 0 1 18.6 9.6 4.75 4.75 0 0 1 17.5 19Z"
      fill="currentColor"
      mask={state === "off" ? `url(#${uid}-gap)` : undefined}
    />
    {#if state === "off"}
      <line x1="3" y1="3" x2="21" y2="21" stroke="currentColor" stroke-width="2" />
    {/if}
  </svg>
</span>

<style>
  .sync {
    display: inline-flex;
  }

  .ok {
    color: var(--ok);
  }

  .pending {
    color: var(--warn);
  }

  .error {
    color: var(--danger);
  }

  .off {
    color: var(--off);
  }
</style>
