<script lang="ts" module>
  export type IconName =
    | "alert"
    | "arrowLeft"
    | "calendar"
    | "check"
    | "close"
    | "crown"
    | "flame"
    | "gear"
    | "help"
    | "home"
    | "info"
    | "lock"
    | "pencil"
    | "plus"
    | "recycle"
    | "repeat"
    | "sun"
    | "thumb"
    | "trash"
    | "trophy";
</script>

<script lang="ts">
  // Generic symbols for the UI. Colors are defind by the environment var: currentColor. `size` overrides preferences.
  import type { Snippet } from "svelte";

  let { name, size }: { name: IconName; size?: number } = $props();

  const icons: Record<IconName, { size: number; body: Snippet }> = {
    alert: { size: 14, body: alert },
    arrowLeft: { size: 24, body: arrowLeft },
    calendar: { size: 22, body: calendar },
    check: { size: 24, body: check },
    close: { size: 24, body: close },
    crown: { size: 14, body: crown },
    flame: { size: 14, body: flame },
    gear: { size: 24, body: gear },
    help: { size: 24, body: help },
    home: { size: 24, body: home },
    info: { size: 18, body: info },
    lock: { size: 16, body: lock },
    pencil: { size: 20, body: pencil },
    plus: { size: 20, body: plus },
    recycle: { size: 24, body: recycle },
    repeat: { size: 14, body: repeat },
    sun: { size: 24, body: sun },
    thumb: { size: 16, body: thumb },
    trash: { size: 24, body: trash },
    trophy: { size: 20, body: trophy },
  };
  const icon = $derived(icons[name]);
</script>

<svg viewBox="0 0 24 24" width={size ?? icon.size} height={size ?? icon.size} aria-hidden="true">
  {@render icon.body()}
</svg>

<!-- warning sign, e.g. for overdue dates -->
{#snippet alert()}
  <path d="M12 3.5L21.5 20H2.5Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" />
  <path d="M12 9.5v4.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
  <circle cx="12" cy="17" r="1.4" fill="currentColor" />
{/snippet}

<!-- back to the previous page -->
{#snippet arrowLeft()}
  <path d="M19.5 12h-15M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
{/snippet}

{#snippet calendar()}
  <rect x="3.5" y="5" width="17" height="15.5" rx="2" fill="none" stroke="currentColor" stroke-width="2" />
  <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
{/snippet}

<!-- check mark to acknowledge changes -->
{#snippet check()}
  <path
    d="M4.5 12.5l5 5 10-11"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
{/snippet}

<!-- X for cancel -->
{#snippet close()}
  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
{/snippet}

<!-- Crown to mark the skygate campaign -->
{#snippet crown()}
  <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
{/snippet}

<!-- flame for streaks -->
{#snippet flame()}
  <path
    d="M12 2.5c.6 3.2-1.4 4.9-3 6.7C7.4 11 6 12.8 6 15.3A6 6 0 0 0 18 15.3c0-2.4-1.1-4.3-2.6-5.8.1 1.7-.6 3-1.8 3.6.4-3.4-.3-7.6-1.6-10.6Z"
    fill="currentColor"
  />
{/snippet}

<!-- cog for preferences -->
{#snippet gear()}
  <g fill="currentColor">
    {#each [0, 45, 90, 135, 180, 225, 270, 315] as angle (angle)}
      <rect x="10.25" y="1.5" width="3.5" height="5" rx="0.8" transform="rotate({angle} 12 12)" />
    {/each}
  </g>
  <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="3.5" />
{/snippet}

<!-- help pages -->
{#snippet help()}
  <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2" />
  <path d="M9.2 9.3a2.9 2.9 0 1 1 4.3 2.5c-.9.5-1.5 1.1-1.5 2.2v.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
  <circle cx="12" cy="17.4" r="1.3" fill="currentColor" />
{/snippet}

<!-- main page -->
{#snippet home()}
  <path d="M3.5 11.5L12 4l8.5 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M6 10v10h12V10" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
{/snippet}

<!-- info sign -->
{#snippet info()}
  <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2" />
  <circle cx="12" cy="7.6" r="1.4" fill="currentColor" />
  <path d="M12 11v6.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
{/snippet}

<!-- for locked tasks  -->
{#snippet lock()}
  <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2" />
  <rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor" />
{/snippet}

<!-- for editing e.g. tasks -->
{#snippet pencil()}
  <path d="M4 20l1-5L15.5 4.5a2.1 2.1 0 0 1 3 3L8 18Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
  <path d="M13.5 6.5l3 3" stroke="currentColor" stroke-width="2" />
{/snippet}

<!-- for new tasks -->
{#snippet plus()}
  <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
{/snippet}

{#snippet recycle()}
  <path d="M19.5 9.5A8 8 0 0 0 5.2 7.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
  <path d="M4.5 3.8v4.4h4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M4.5 14.5a8 8 0 0 0 14.3 1.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
  <path d="M19.5 20.2v-4.4h-4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
{/snippet}

<!-- recurring tasks -->
{#snippet repeat()}
  <path d="M19 12a7 7 0 1 1-2.05-4.95" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
  <path d="M17.5 3.5v4h-4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
{/snippet}

<!-- "Today" page -->
{#snippet sun()}
  <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2" />
  <path
    d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
  />
{/snippet}

<!-- thumbs up: entries completed today -->
{#snippet thumb()}
  <path d="M3 10h4v10H3z" fill="currentColor" />
  <path
    d="M8.5 19.5V10l4-6.5c1.3 0 2.2 1 2 2.3L14 9.5h5.2a2 2 0 0 1 2 2.4l-1.4 6a2 2 0 0 1-2 1.6Z"
    fill="currentColor"
  />
{/snippet}

{#snippet trash()}
  <path d="M4 6.5h16M9.5 6.5V4.5h5v2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M6 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h7a1.5 1.5 0 0 0 1.5-1.4l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
  <path d="M10 10.5v6.5M14 10.5v6.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
{/snippet}

<!-- rewards -->
{#snippet trophy()}
  <path d="M7 4h10v5a5 5 0 0 1-10 0Z" fill="currentColor" />
  <path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
  <path d="M12 14v4M8.5 20.5h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
{/snippet}
