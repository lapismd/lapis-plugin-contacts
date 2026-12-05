<script lang="ts">
  import ContactsShell from "../contacts/ContactsShell.svelte";
  import { previewMarkdownSession } from "./markdown-session";
  import { previewStore } from "./fixtures";
  let {
    initialPath = "",
    compact = false,
  }: { initialPath?: string; compact?: boolean } = $props();
  const store = previewStore();
  function openMarkdownSession() {
    return previewMarkdownSession(store.files);
  }
</script>

<ContactsShell {store} {openMarkdownSession} {initialPath} {compact} />
