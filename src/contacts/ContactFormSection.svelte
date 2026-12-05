<script lang="ts">
  import type { Snippet } from "svelte";
  import FormSectionHeader from "@lapismd/design-core/forms/FormSectionHeader.svelte";
  let {
    title,
    populated,
    children,
  }: { title: string; populated: boolean; children: Snippet } = $props();
  let open = $state(true);
</script>

<section
  aria-label={title}
  class="ui-configured-array"
  data-appearance="subsection"
>
  {#if populated}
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
  {:else}
    <div class="ui-configured-array__title-row">
      <p class="ui-configured-array__title">{title}</p>
    </div>
  {/if}
  {#if open || !populated}{@render children()}{/if}
</section>
