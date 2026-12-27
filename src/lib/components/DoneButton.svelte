<script lang="ts">
  // Done button with a green check mark. The label is shown as tooltip and read by screen readers,
  // e.g. "Erledigt – XP ab 9.1.".
  import IconButton from "./IconButton.svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    label: string;
    disabled?: boolean;
    onclick: () => void;
  }

  let { label, disabled = false, onclick }: Props = $props();
</script>

<IconButton kind="ok" {label} {disabled} {onclick}><Icon name="check" /></IconButton>
