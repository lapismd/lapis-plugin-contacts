<script lang="ts">
  import type { Snippet } from "svelte";
  import FormSectionHeader from "@lapismd/design-core/forms/FormSectionHeader.svelte";
  let { title, children }: { title: string; children: Snippet } = $props();
  let open = $state(true);
</script>

<section
  aria-label={title}
  class="ui-configured-array"
  data-appearance="default"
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
