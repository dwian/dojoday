<script lang="ts">
  // List entry used on the start page, the done list and the campaign page: title and buttons in
  // the first row, info and extras (e.g. a checklist) below. While editing, the form replaces it.
  import type { Snippet } from "svelte";

  interface Props {
    /** Show the form (`editor`) instead of the entry */
    editing?: boolean;
    editor?: Snippet;
    name: Snippet;
    actions?: Snippet;
    meta?: Snippet;
    /** Show the info line (e.g. only if there are dates) */
    showMeta?: boolean;
    /** Extra content below the info line; needs `grid-column: 1 / -1` for full width. */
    children?: Snippet;
    /** Dimmed title (done, locked) */
    muted?: boolean;
    /** Dimmed and struck-through title */
    struck?: boolean;
  }

  let { editing = false, editor, name, actions, meta, showMeta = true, children, muted = false, struck = false }: Props = $props();
</script>

<li class={editing ? "editing" : "item"}>
  {#if editing && editor}
    {@render editor()}
  {:else}
    <span class={["name", { muted: muted || struck, struck }]}>{@render name()}</span>
    <span class="actions">{@render actions?.()}</span>
    {#if meta && showMeta}
      <span class="meta">{@render meta()}</span>
    {/if}
    {@render children?.()}
  {/if}
</li>

<style>
  li {
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--divider);
  }

  .item {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: 0.5rem;
    row-gap: 0.15rem;
  }

  .name {
    min-width: 0;
    font-family: var(--font-entry);
    overflow-wrap: anywhere;
  }

  .muted {
    color: var(--text-muted);
  }

  .struck {
    text-decoration: line-through;
  }

  .actions {
    display: flex;
    gap: 0.35rem;
  }

  .meta {
    grid-column: 1 / -1;
  }
</style>
