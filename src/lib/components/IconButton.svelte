<script lang="ts">
  // Button with an icon; the label is shown as tooltip and read by screen readers.
  // `kind` sets the color: ok (green), danger (red), neutral.
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    kind?: "ok" | "danger" | "neutral";
    disabled?: boolean;
    onclick: () => void;
    children: Snippet;
  }

  let { label, kind = "neutral", disabled = false, onclick, children }: Props = $props();
</script>

<button class={["icon-button", kind]} {disabled} aria-label={label} title={label} {onclick}>
  {@render children()}
</button>

<style>

  .ok {
    color: var(--ok);
  }

  .danger {
    color: var(--danger);
  }

  .neutral {
    color: var(--icon);
    background: transparent;
  }

</style>
