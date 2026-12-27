<script lang="ts">
  // Calendar icon in the settings header. Configured: tapping syncs. Not configured: greyed out,
  // tapping jumps to the calendar section. Blue while syncing, red after an error.
  import { session } from "../app/session.svelte";
  import { calendarErrorText } from "../calendar/errorText";
  import Icon from "./Icon.svelte";

  interface Props {
    /** Link target when not configured, e.g. "#calendar" */
    setupTarget: string;
  }
  let { setupTarget }: Props = $props();

  const t = $derived(session.t);
  const cal = $derived(session.calendar);

  const state = $derived(
    !cal?.configured ? "off" : cal.running ? "running" : cal.error ? "error" : "ok",
  );
  const label = $derived.by(() => {
    switch (state) {
      case "off":
        return t("calendar.icon.off");
      case "running":
        return t("calendar.icon.running");
      case "error":
        return t("calendar.icon.error", { message: cal?.error ? calendarErrorText(cal.error, t) : "" });
      default:
        return t("calendar.syncNow");
    }
  });

  function onclick() {
    if (cal?.configured) void cal.run();
    else document.querySelector(setupTarget)?.scrollIntoView({ behavior: "smooth" });
  }
</script>

<button class="icon-button cal-sync {state}" aria-label={label} title={label} disabled={state === "running"} {onclick}>
  <Icon name="calendar" />
</button>

<style>
  .cal-sync.ok {
    color: var(--text);
  }

  .cal-sync.off {
    color: var(--off);
  }

  .cal-sync.running {
    color: var(--link);
  }

  .cal-sync.error {
    color: var(--danger);
  }

  /* Do not look greyed out while syncing */
  .cal-sync.running:disabled {
    opacity: 1;
  }
</style>
