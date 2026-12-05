<script lang="ts">
  import ContactsShell from "../contacts/ContactsShell.svelte";
  import { previewMarkdownSession } from "./markdown-session";
  import { previewStore } from "./fixtures";
  let {
    initialPath = "",
    compact = false,
  }: { initialPath?: string; compact?: boolean } = $props();
  const store = previewStore();
  async function readVaultTags() {
    const session = await openMarkdownSession();
    try {
      const facets = await session.app.metadataCache.queryFacets({
        kind: "tag",
        limit: 10000,
      });
      return facets.flatMap((row) =>
        typeof row.value === "string" ? [row.value.replace(/^#/, "")] : [],
      );
    } finally {
      await session.dispose();
    }
  }
  function openMarkdownSession() {
    return previewMarkdownSession(store.files);
  }
</script>

<ContactsShell
  {readVaultTags}
  {store}
  {openMarkdownSession}
  {initialPath}
  {compact}
/>
