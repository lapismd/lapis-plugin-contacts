<script lang="ts">
  import { untrack } from "svelte";
  import ContactsShell from "../contacts/ContactsShell.svelte";
  import { previewMarkdownSession } from "./markdown-session";
  import { previewStore } from "./fixtures";
  let {
    initialPath = "",
    compact = false,
    revealPath,
    folder,
  }: {
    initialPath?: string;
    compact?: boolean;
    revealPath?: (path: string) => void;
    /** Contacts folder, as the plugin settings would supply it. */
    folder?: string;
  } = $props();
  const store = previewStore();
  // Read once, as the host applies settings when it mounts the view.
  untrack(() => folder && store.configure(folder, store.interval));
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
  {revealPath}
/>
