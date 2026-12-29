<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { session } from "../lib/app/session.svelte";
  import { loadStartPage } from "../lib/app/preferences";

  let { children } = $props();

  onMount(() => {
    void session.init();
  });

  // Language of the page for screen readers and hyphenation (app.html starts with "de")
  $effect(() => {
    document.documentElement.lang = session.locale;
  });

  /** The start page setting applies once, when the app has loaded. */
  let started = false;

  $effect(() => {
    const view = session.view;
    if (!view) return;
    // First start (no salutation yet): setup assistant, whichever page is open
    if (view.profile.salutation === null) {
      if (page.url.pathname !== resolve("/setup")) void goto(resolve("/setup"), { replaceState: true });
      return;
    }
    if (started) return;
    started = true;
    // The main page stays below "Today" in the history, so "back" (Android) leads there.
    if (page.url.pathname === resolve("/") && loadStartPage() === "today") void goto(resolve("/today"));
  });
</script>

<main>
  {#if session.loadError}
    <p class="error">{session.t("error.load", { message: session.loadError })}</p>
  {:else if session.view}
    {@render children()}
  {/if}
</main>

<style>
  /*
   * Color schemes. All components use only these variables.
   * - no data-theme ("system"): light or dark according to the OS setting,
   * - data-theme="light" | "dark" | "rainbow": chosen explicitly (see lib/app/displayMode.ts).
   * Status colors have at least 3:1 contrast to the background (WCAG for icons).
   */
  :global(:root) {
    --bg: #f6f6f6;
    --surface: #ffffff;
    --text: #0f0f0f;
    --text-muted: #666666;
    --border: #cccccc;
    --divider: #dddddd;
    --shadow: rgba(0, 0, 0, 0.1);
    --link: #396cd8;
    --ok: #43a047;
    --warn: #c77c00;
    --danger: #c62828;
    --error: #b00020;
    --icon: #555555;
    --off: #888888;
    --notice-bg: #fff4ce;
    --streak: #d84315;
    --done-today: #e65100;
    --progress: #396cd8;
    /* Accents for sections and attributes; colorful only in the rainbow scheme */
    --accent-jdi: var(--text);
    --accent-ritual: var(--text);
    --accent-quest: var(--text);
    --attr-body: var(--progress);
    --attr-mind: var(--progress);
    --attr-charisma: var(--progress);
    --attr-craft: var(--progress);
    --attr-knowledge: var(--progress);
    /* Campaign colors: fixed set, colorful in every mode */
    --campaign-red: #e53935;
    --campaign-orange: #ef6c00;
    --campaign-yellow: #f9a825;
    --campaign-green: #43a047;
    --campaign-teal: #00897b;
    --campaign-blue: #1e88e5;
    --campaign-purple: #8e24aa;
    --campaign-pink: #d81b60;
    /* Campaign colors for text, at least 4.5:1 to --bg and --surface */
    --campaign-red-text: #da201c;
    --campaign-orange-text: #b25000;
    --campaign-yellow-text: #9a6104;
    --campaign-green-text: #347c37;
    --campaign-teal-text: #007a6d;
    --campaign-blue-text: #1670bf;
    --campaign-purple-text: #8e24aa;
    --campaign-pink-text: #d31a5e;
    --crown: #c99700;
    /* Font of titles and the character card (bundled in static/fonts) */
    --font-display: "Uncial Antiqua", Georgia, serif;
    --display-weight: normal; /* Uncial Antiqua has a single weight */
    --font-body: Inter, Avenir, Helvetica, Arial, sans-serif;
    /* Titles of list entries: Uncial Antiqua is unreadable at this size */
    --font-entry: var(--font-body);
    color-scheme: light dark;
  }

  /* Dark values, shared by "dark", "rainbow" and "system" with a dark OS setting */
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme])) {
      --bg: #2f2f2f;
      --surface: #1f1f1f;
      --text: #f6f6f6;
      --text-muted: #aaaaaa;
      --border: #444444;
      --divider: #444444;
      --shadow: transparent;
      --link: #8ab4f8;
      --ok: #66bb6a;
      --warn: #fdd835;
      --danger: #ef5350;
      --error: #ff8a80;
      --icon: #bbbbbb;
      --notice-bg: #5a4b00;
      --streak: #ff8a65;
      --done-today: #ffa726;
      --progress: #8ab4f8;
      --campaign-red: #ef5350;
      --campaign-orange: #ffa726;
      --campaign-yellow: #ffee58;
      --campaign-green: #66bb6a;
      --campaign-teal: #26a69a;
      --campaign-blue: #42a5f5;
      --campaign-purple: #ba68c8;
      --campaign-pink: #f06292;
      --campaign-red-text: #f26f6c;
      --campaign-orange-text: #ffa726;
      --campaign-yellow-text: #ffee58;
      --campaign-green-text: #66bb6a;
      --campaign-teal-text: #27aa9e;
      --campaign-blue-text: #42a5f5;
      --campaign-purple-text: #c47ed0;
      --campaign-pink-text: #f16b98;
      --crown: #ffd54f;
    }
  }

  :global(:root[data-theme="light"]) {
    color-scheme: light;
  }

  :global(:root[data-theme="dark"]),
  :global(:root[data-theme="rainbow"]) {
    --bg: #2f2f2f;
    --surface: #1f1f1f;
    --text: #f6f6f6;
    --text-muted: #aaaaaa;
    --border: #444444;
    --divider: #444444;
    --shadow: transparent;
    --link: #8ab4f8;
    --ok: #66bb6a;
    --warn: #fdd835;
    --danger: #ef5350;
    --error: #ff8a80;
    --icon: #bbbbbb;
    --notice-bg: #5a4b00;
    --streak: #ff8a65;
    --done-today: #ffa726;
    --progress: #8ab4f8;
    --campaign-red: #ef5350;
    --campaign-orange: #ffa726;
    --campaign-yellow: #ffee58;
    --campaign-green: #66bb6a;
    --campaign-teal: #26a69a;
    --campaign-blue: #42a5f5;
    --campaign-purple: #ba68c8;
    --campaign-pink: #f06292;
    --campaign-red-text: #f26f6c;
    --campaign-orange-text: #ffa726;
    --campaign-yellow-text: #ffee58;
    --campaign-green-text: #66bb6a;
    --campaign-teal-text: #27aa9e;
    --campaign-blue-text: #42a5f5;
    --campaign-purple-text: #c47ed0;
    --campaign-pink-text: #f16b98;
    --crown: #ffd54f;
    color-scheme: dark;
  }

  /* Rainbow: dark, slightly violet background with bright accents */
  :global(:root[data-theme="rainbow"]) {
    --bg: #1c1a26;
    --surface: #282438;
    --border: #4a4560;
    --divider: #3a3550;
    --link: #5c9cf0; /* contrast 6.1:1 to --bg, 5.3:1 to --surface */
    --accent-jdi: #ffca28; /* sun yellow */
    --accent-ritual: #26c6da;
    --accent-quest: #d4a5bd; /* warm old rose with a hint of blue */
    --attr-body: #ef5350;
    --attr-mind: #ba68c8;
    --attr-charisma: #ffa726;
    --attr-craft: #66bb6a;
    --attr-knowledge: #42a5f5;
    --font-display: Comfortaa, Inter, Avenir, Helvetica, Arial, sans-serif;
    --display-weight: bold;
    --font-entry: var(--font-display);
  }

  @font-face {
    font-family: "Uncial Antiqua";
    src: url("/fonts/UncialAntiqua-Regular.ttf") format("truetype");
    font-display: swap;
  }

  /* Variable font with the weights 300 to 700 */
  @font-face {
    font-family: Comfortaa;
    src: url("/fonts/Comfortaa-wght.ttf") format("truetype");
    font-weight: 300 700;
    font-display: swap;
  }

  /* Elements in the display font; no synthetic bold for fonts without a bold weight */
  :global(h1),
  :global(h2),
  :global(.display-font) {
    font-family: var(--font-display);
    font-synthesis: none;
  }

  :global(h1),
  :global(h2) {
    font-weight: var(--display-weight);
  }

  :global(:root) {
    font-family: var(--font-body);
    font-size: 16px;
    line-height: 1.5;
    color: var(--text);
    background-color: var(--bg);
    -webkit-text-size-adjust: 100%;
  }

  /* Wrapper from app.html; styled here instead of a style attribute because the CSP blocks inline styles */
  :global(#app) {
    display: contents;
  }

  main {
    max-width: 40rem;
    margin: 0 auto;
    /* Little top padding: on Android, MainActivity already insets the content below the status
       bar. env() covers platforms that report cutouts via CSS. */
    padding: max(0.25rem, env(safe-area-inset-top)) 1rem max(1rem, env(safe-area-inset-bottom));
  }

  :global(h1) {
    font-size: 1.5rem;
  }

  /* Top bar of every page: same height, so switching pages does not make the content jump */
  :global(main > nav:first-child) {
    display: flex;
    align-items: center;
    min-height: 2.5rem;
  }

  /* Read by screen readers, not shown (e.g. "overdue", which is otherwise only a colour). */
  :global(.visually-hidden) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  :global(h2) {
    font-size: 1.1rem;
    margin: 1.5rem 0 0.5rem;
  }

  :global(.hint),
  :global(.meta) {
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  :global(.error) {
    color: var(--error);
  }

  /* Lists made of EntryItem entries */
  :global(ul.entries) {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  :global(.notice) {
    padding: 0.75rem;
    border-radius: 8px;
    background: var(--notice-bg);
  }

  :global(.card) {
    padding: 1rem;
    border-radius: 8px;
    background: var(--surface);
    box-shadow: 0 2px 2px var(--shadow);
  }

  :global(.row) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin: 1rem 0;
  }

  :global(input:not([type="checkbox"]):not([type="radio"])),
  :global(select),
  :global(option),
  :global(button) {
    border-radius: 8px;
    border: 1px solid var(--border);
    padding: 0.5em 1em;
    font-size: 1em;
    font-family: inherit;
    color: var(--text);
    background-color: var(--surface);
  }

  :global(button) {
    cursor: pointer;
  }

  :global(button:hover) {
    border-color: var(--link);
  }

  :global(button:disabled) {
    opacity: 0.6;
    cursor: default;
  }

  :global(button.secondary) {
    background: transparent;
  }

  /*
   * Icon buttons: only the icon, no border or background. They stay real buttons (keyboard,
   * screen readers); hover adds a light background, keyboard focus an outline.
   */
  :global(button.icon-button),
  :global(button.icon),
  :global(a.icon-link) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: transparent;
    padding: 0.35em 0.45em;
    border-radius: 6px;
  }

  :global(a.icon-link) {
    color: inherit;
  }

  :global(button.icon-button:hover:not(:disabled)),
  :global(button.icon:hover:not(:disabled)),
  :global(a.icon-link:hover) {
    background: var(--divider);
  }

  :global(button.icon-button:focus-visible),
  :global(button.icon:focus-visible),
  :global(a.icon-link:focus-visible) {
    outline: 2px solid var(--link);
    outline-offset: 1px;
  }

  :global(a) {
    color: var(--link);
    font-weight: 600;
    text-decoration: none;
  }

  :global(a:focus-visible) {
    outline: 2px solid var(--link);
    outline-offset: 2px;
    border-radius: 2px;
  }

  /*
   * Forms on their own pages: labels on the left, fields stacked on the right, save and cancel
   * right-aligned below.
   */
  :global(.form-grid) {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    align-items: center;
    gap: 0.6rem 1rem;
    margin: 1rem 0;
  }

  :global(.form-grid .form-label) {
    color: var(--text-muted);
  }

  :global(.form-grid .control) {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
  }

  :global(.form-grid .control > input:not([type="checkbox"])),
  :global(.form-grid .control > select) {
    flex: 1;
    min-width: 0;
  }

  :global(.form-grid .control > input.narrow) {
    flex: 0 0 4.5em;
  }

  :global(.form-grid .form-hint) {
    grid-column: 2;
    margin: -0.3rem 0 0;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  :global(.form-grid .form-hint.error) {
    color: var(--error);
  }

  :global(.form-actions) {
    grid-column: 1 / -1;
    display: flex;
    justify-content: flex-end;
    gap: 0.25rem;
  }
</style>
