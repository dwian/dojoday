<script lang="ts">
  // Collapsible section of the start page; <details> is native and accessible. The plus for
  // creating entries sits on the right of the heading row.
  import type { Snippet } from "svelte";
  import Icon from "../Icon.svelte";

  interface Props {
    heading: string;
    /** Color of heading and disclosure marker (colorful only in the rainbow scheme) */
    accent?: "ritual" | "quest";
    /** Target (created with resolve()) and label of the plus link */
    add?: { href: string; label: string };
    /** Extra content in the heading row */
    extra?: Snippet;
    children: Snippet;
  }

  let { heading, accent, add, extra, children }: Props = $props();
</script>

<details class={accent} open>
  <summary>
    <h2>{heading}</h2>
    {#if add}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- add.href already comes from resolve() -->
      <a class="icon-link add" href={add.href} aria-label={add.label} title={add.label}><Icon name="plus" /></a>
    {/if}
    {@render extra?.()}
  </summary>
  {@render children()}
</details>

<style>
  details {
    margin-top: 1.5rem;
  }

  summary {
    cursor: pointer;
  }

  /* Keep the heading on the line of the disclosure marker. Larger than other h2, so sections stay
     distinguishable from colored campaign quests. */
  h2 {
    display: inline;
    font-size: calc(1.1rem + 4pt);
  }

  .ritual h2,
  .ritual summary::marker {
    color: var(--accent-ritual);
  }

  .quest h2,
  .quest summary::marker {
    color: var(--accent-quest);
  }

  /* Plus aligned right in the heading row, in the column of the entry buttons */
  .add {
    float: right;
    color: var(--icon);
  }

  /* The floating plus ends with the heading row; the entries below do not flow around it. */
  summary::after {
    content: "";
    display: block;
    clear: both;
  }
</style>
