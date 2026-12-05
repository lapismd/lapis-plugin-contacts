<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";
  import type { Users } from "@lucide/svelte";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Tooltip from "@lapismd/design-core/shadcn/tooltip";
  import { mergeProps } from "bits-ui";
  let {
    icon: Icon,
    label,
    count,
    compact,
    active,
    ...button
  }: HTMLButtonAttributes & {
    icon: typeof Users;
    label: string;
    count?: number;
    compact: boolean;
    active?: boolean;
  } = $props();
</script>

{#if compact}
  <Tooltip.Provider delayDuration={100}
    ><Tooltip.Root
      ><Tooltip.Trigger>
        {#snippet child({ props })}
          <Button
            {...mergeProps(props, button)}
            type="button"
            variant="ghost"
            size="icon-sm"
            class="nav-square"
            aria-label={label}
            aria-pressed={active}
          >
            <Icon aria-hidden="true" />
          </Button>
        {/snippet}
      </Tooltip.Trigger><Tooltip.Content side="right"
        >{label}{#if count !== undefined}
          · {count}{/if}</Tooltip.Content
      ></Tooltip.Root
    ></Tooltip.Provider
  >
{:else}
  <button {...button} type="button" class="nav-item" aria-pressed={active}>
    <Icon aria-hidden="true" /><span>{label}</span
    >{#if count !== undefined}<small>{count}</small>{/if}
  </button>
{/if}
