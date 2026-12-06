<script lang="ts">
  import { untrack, type Snippet } from "svelte";
  import FormSectionHeader from "@lapismd/design-core/forms/FormSectionHeader.svelte";
  let {
    title,
    empty = false,
    children,
  }: {
    title: string;
    /** No entries yet: start collapsed and mute the heading. */
    empty?: boolean;
    children: Snippet;
  } = $props();
  let open = $state(untrack(() => !empty));
</script>

<section
  aria-label={title}
  class="ui-configured-array"
  data-appearance="default"
  data-empty={empty || undefined}
>
  <FormSectionHeader
    {title}
    index={0}
    total={1}
    {open}
    editable={false}
    removable={false}
    movable={false}
    titleToggleable
    onToggle={() => (open = !open)}
  />
  {#if open}{@render children()}{/if}
</section>
