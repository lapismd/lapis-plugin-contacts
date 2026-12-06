<script lang="ts">
  import {
    WorkspaceShell,
    type WorkspaceShellProps,
  } from "@lapis-notes/workspace";
  import { onMount } from "svelte";
  import type { App } from "@lapis-notes/api";
  import "@lapis-notes/ui/theme.css";

  import { bootContactsShell, type ShellOptions } from "./boot";

  let {
    displayMode = "desktop",
    options = {},
  }: {
    displayMode?: WorkspaceShellProps["displayMode"];
    options?: ShellOptions;
  } = $props();

  let app = $state<App | null>(null);
  let status = $state<"booting" | "ready" | "error">("booting");
  let errorMessage = $state("");
  let root = $state<HTMLDivElement>();

  $effect(() => {
    if (!root || !app) return;
    const ownedRoot = root as HTMLDivElement & { __lapisApp?: App };
    ownedRoot.__lapisApp = app;
    return () => {
      if (ownedRoot.__lapisApp === app) delete ownedRoot.__lapisApp;
    };
  });

  onMount(() => {
    let cancelled = false;
    const runtimePromise = bootContactsShell(options);
    void runtimePromise
      .then((runtime) => {
        if (cancelled) return;
        app = runtime.app;
        status = "ready";
      })
      .catch((error) => {
        status = "error";
        errorMessage = error instanceof Error ? error.message : String(error);
      });

    return () => {
      cancelled = true;
      void runtimePromise.then((runtime) => runtime.dispose());
    };
  });
</script>

<div
  bind:this={root}
  class="contacts-shell-demo"
  class:contacts-shell-demo--mobile={displayMode === "mobile"}
  data-testid="contacts-shell-demo"
  data-display-mode={displayMode}
  data-status={status}
>
  <span
    class="contacts-shell-demo__status"
    data-testid="contacts-shell-status"
  >
    {status}
  </span>
  {#if status === "error"}
    <div class="contacts-shell-demo__error" role="alert">
      Unable to start the Contacts workspace: {errorMessage}
    </div>
  {:else if app}
    <WorkspaceShell {app} {displayMode} workspaceLabel="Contacts" />
  {/if}
</div>

<style>
  :global(html:has(body.sb-main-fullscreen .contacts-shell-demo)),
  :global(body.sb-main-fullscreen:has(.contacts-shell-demo)) {
    height: 100%;
    height: 100dvh;
    max-height: 100%;
    overflow: hidden;
  }

  :global(
    body.sb-main-fullscreen:has(#storybook-root .contacts-shell-demo)
      #storybook-root
  ),
  :global(
    body.sb-main-fullscreen #storybook-root:has(.contacts-shell-demo) > *
  ) {
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
    min-height: 0;
    overflow: hidden;
    padding: 0 !important;
  }

  .contacts-shell-demo {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    max-height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    color: var(--ui-workspace-foreground, var(--foreground));
    background: var(--ui-workspace-background, var(--background));
  }

  :global(.workspace-shell-docs-canvas) .contacts-shell-demo {
    height: 700px;
    max-height: 700px;
    min-height: 700px;
  }

  .contacts-shell-demo--mobile {
    width: min(26.875rem, 100%);
    margin-inline: auto;
    border-inline: 1px solid var(--ui-border, var(--border));
    box-shadow: 0 1.5rem 4rem
      color-mix(in srgb, var(--foreground) 14%, transparent);
  }

  .contacts-shell-demo
    > :global([data-ui-component="lapis-workspace-shell"]) {
    flex: 1 1 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
  }

  .contacts-shell-demo__status {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
  }

  .contacts-shell-demo__error {
    margin: 2rem;
    border: 1px solid var(--ui-border, currentColor);
    border-radius: 0.5rem;
    padding: 1rem;
  }
</style>
