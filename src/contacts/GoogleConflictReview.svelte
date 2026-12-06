<script lang="ts">
  import { MergeEditor, type MergeResolvedChange } from "@lapismd/design-core/diff";
  import type { GoogleConflict } from "../lib/google/conflict-queue";

  let {
    conflicts,
    onResolve,
    onDismiss,
  }: {
    conflicts: readonly GoogleConflict[];
    onResolve: (path: string, resolved: string) => void | Promise<void>;
    onDismiss?: (path: string) => void;
  } = $props();

  let selected = $state("");
  let active = $derived(
    conflicts.find((entry) => entry.path === selected) ?? conflicts[0],
  );
  // The centre pane starts from the last import; accepting a side replaces it.
  let seed = $state("");
  let revision = $state(0);
  let merge = $state<MergeResolvedChange>({
    resolved: false,
    conflictCount: 0,
    unresolvedConflictCount: 0,
    content: "",
  });
  let busy = $state(false);
  let error = $state("");
  let seededFor = "";

  $effect(() => {
    const entry = active;
    const key = entry ? entry.path + "\u0000" + entry.right : "";
    if (key === seededFor) return;
    seededFor = key;
    seed = entry?.base ?? "";
    revision++;
    error = "";
  });

  function use(side: "left" | "right") {
    if (!active) return;
    seed = active[side];
    revision++;
  }

  async function save() {
    if (!active || !merge.resolved || busy) return;
    busy = true;
    error = "";
    try {
      await onResolve(active.path, merge.content);
    } catch (reason) {
      error = reason instanceof Error ? reason.message : String(reason);
    } finally {
      busy = false;
    }
  }

  const title = (path: string) => path.split("/").pop()!.replace(/\.md$/, "");
</script>

<section class="google-conflicts" aria-labelledby="google-conflicts-title">
  <header>
    <h2 id="google-conflicts-title">Google sync conflicts</h2>
    <span class="count">
      {conflicts.length}
      {conflicts.length === 1 ? "contact" : "contacts"} to review
    </span>
  </header>
  {#if !active}
    <p class="empty">Nothing to review. Local and Google fields agree.</p>
  {:else}
    <div class="body">
      <ul class="list" aria-label="Contacts with conflicts">
        {#each conflicts as entry (entry.path)}
          <li>
            <button
              type="button"
              aria-current={entry.path === active.path}
              onclick={() => (selected = entry.path)}
            >
              {title(entry.path)}
            </button>
          </li>
        {/each}
      </ul>
      <div class="editor">
        <div class="actions">
          <button type="button" onclick={() => use("left")}>Use local</button>
          <button type="button" onclick={() => use("right")}>Use Google</button>
          {#if onDismiss}
            <button type="button" onclick={() => onDismiss(active.path)}>
              Review later
            </button>
          {/if}
          <button
            type="button"
            class="primary"
            disabled={!merge.resolved || busy}
            onclick={save}
          >
            Save resolution
          </button>
        </div>
        {#if error}<p class="error" role="alert">{error}</p>{/if}
        {#key revision + active.path}
          <MergeEditor
            mode="three-way"
            left={active.left}
            base={seed}
            right={active.right}
            leftLabel="Local"
            baseLabel="Resolved"
            rightLabel="Google"
            path={active.path}
            language="yaml"
            editableSides={["base"]}
            onResolvedChange={(change) => (merge = change)}
          />
        {/key}
      </div>
    </div>
  {/if}
</section>

<style>
  .google-conflicts {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-height: 0;
    height: 100%;
    padding: 1rem;
  }
  header {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
  }
  h2 {
    margin: 0;
    font-size: 1.1rem;
  }
  .count,
  .empty {
    color: var(--muted-foreground, #666);
  }
  .body {
    display: grid;
    grid-template-columns: minmax(8rem, 14rem) 1fr;
    gap: 1rem;
    flex: 1;
    min-height: 0;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    overflow: auto;
  }
  .list button {
    width: 100%;
    text-align: start;
  }
  .list button[aria-current="true"] {
    font-weight: 600;
  }
  .editor {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-height: 24rem;
    min-width: 0;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .error {
    margin: 0;
    color: var(--destructive, #b00020);
  }
</style>
