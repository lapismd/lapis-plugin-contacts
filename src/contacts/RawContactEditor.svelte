<script lang="ts">
  import Mira from "@lapismd/mira";
  import "@lapismd/mira/styles.css";
  import { untrack } from "svelte";
  let {
    source,
    path,
    onsave,
    oncancel,
  }: {
    source: string;
    path: string;
    onsave: (draft: string, initial: string) => void;
    oncancel: () => void;
  } = $props();
  const initial = untrack(() => source);
  let draft = $state(initial),
    error = $state("");
  function save() {
    try {
      onsave(draft, initial);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<section class="raw-contact" aria-label="Raw contact Markdown">
  <header>
    <h2>{path}</h2>
    <div class="identity-actions">
      <button class="action" onclick={oncancel}>Cancel</button><button
        class="action primary"
        onclick={save}>Save Markdown</button
      >
    </div>
  </header>
  {#if error}<p role="alert">{error}</p>{/if}
  <Mira
    bind:value={draft}
    mode="source"
    theme="mira contacts"
    toolbar={false}
    sourcePath={path}
    htmlPolicy="safe"
    lineWrapping
  />
</section>
