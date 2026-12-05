<script lang="ts">
  import ContactsShell from "../contacts/ContactsShell.svelte";
  import { previewStore } from "./fixtures";
  let {
    initialPath = "",
    compact = false,
  }: { initialPath?: string; compact?: boolean } = $props();
  const store = previewStore();
</script>

<ContactsShell {store} {initialPath} {compact} />
