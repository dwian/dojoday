<script lang="ts" generics="T extends string">
  // Option labels come from the translation key `${prefix}.${value}`.
  // All other props are passed through to the <select>.
  import type { HTMLSelectAttributes } from "svelte/elements";
  import { session } from "../app/session.svelte";
  import type { MessageKey } from "../i18n/de";

  interface Props extends Omit<HTMLSelectAttributes, "value"> {
    value: T;
    options: readonly T[];
    prefix: string;
    params?: Record<string, string | number>;
  }

  let { value = $bindable(), options, prefix, params, ...rest }: Props = $props();
</script>

<select bind:value {...rest}>
  {#each options as o (o)}
    <option value={o}>{session.t(`${prefix}.${o}` as MessageKey, params)}</option>
  {/each}
</select>
