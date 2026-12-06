<script lang="ts">
  import GoogleConflictReview from "./GoogleConflictReview.svelte";
  import type {
    GoogleConflict,
    GoogleConflictQueue,
  } from "../lib/google/conflict-queue";

  let { queue }: { queue: GoogleConflictQueue } = $props();
  let conflicts = $state.raw<readonly GoogleConflict[]>([]);
  $effect(() => queue.subscribe((entries) => (conflicts = entries)));
</script>

<GoogleConflictReview
  {conflicts}
  onResolve={(path, text) => queue.resolve(path, text)}
  onDismiss={(path) => queue.dismiss(path)}
/>
