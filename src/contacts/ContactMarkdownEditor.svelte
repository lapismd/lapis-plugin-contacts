<script module lang="ts">
  import type { App } from "@lapis-notes/api";
  export type ContactEditorMode = "live-preview" | "source";
  export type MarkdownSession = { app: App; dispose: () => Promise<void> };
  export type OpenMarkdownSession = () => Promise<MarkdownSession>;
</script>

<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { Editor } from "@lapis-notes/api";
  import { diagnosticCount } from "@lapis-notes/api/editor";
  import { Prec } from "@codemirror/state";
  import { EditorView } from "@codemirror/view";
  let {
    openMarkdownSession,
    sourcePath,
    mode,
    value = $bindable(),
  }: {
    openMarkdownSession: OpenMarkdownSession;
    sourcePath: string;
    mode: ContactEditorMode;
    value: string;
  } = $props();

  let host: HTMLDivElement;
  let editor = $state.raw<Editor>();
  let error = $state("");
  let revision = $state(0);
  const updateDraft = EditorView.updateListener.of((update) => {
    if (update.docChanged) value = update.state.doc.toString();
  });
  const diagnosticLayout = EditorView.editorAttributes.of((view) =>
    diagnosticCount(view.state) === 0
      ? { class: "contact-editor-no-diagnostics" }
      : null,
  );
  const focusStyle = EditorView.theme({
    "&.cm-focused, .cm-content:focus, .cm-scroller:focus": {
      outline: "none",
      boxShadow: "none",
    },
  });

  // Lapis installs component lifecycle hooks when it constructs the review App.
  const sessionReady = untrack(() => openMarkdownSession());
  onMount(() => {
    let closed = false;
    let session: MarkdownSession | undefined;
    let unsubscribe: (() => void) | undefined;
    void sessionReady
      .then(async (opened) => {
        if (closed) {
          await opened.dispose();
          return;
        }
        session = opened;
        const { app } = session;
        const refresh = () => {
          revision++;
        };
        const configuration = app.configuration.on("updated", refresh);
        const enabled = app.plugins.on("plugin-enabled", refresh);
        const disabled = app.plugins.on("plugin-disabled", refresh);
        unsubscribe = () => {
          app.configuration.offref(configuration);
          app.plugins.offref(enabled);
          app.plugins.offref(disabled);
        };
        const buffer = new Editor(value, [], app);
        buffer.persistence = "external";
        buffer.file = app.vault.getFileByPath(sourcePath);
        host.append(buffer.view.dom);
        editor = buffer;
      })
      .catch((cause) => {
        if (!closed) error = String(cause);
      });

    return () => {
      closed = true;
      unsubscribe?.();
      editor?.destroy();
      if (session) void session.dispose();
    };
  });

  $effect(() => {
    const buffer = editor;
    const activeMode = mode;
    const file = sourcePath;
    void revision;
    if (!buffer) return;
    untrack(() => {
      const extensions = buffer.app.editorExtensions("markdown", {
        mode: activeMode,
        file,
        surface: { id: "contacts-profile" },
      });
      buffer.updateExtensions([
        ...extensions,
        updateDraft,
        diagnosticLayout,
        focusStyle,
        Prec.highest(
          EditorView.contentAttributes.of({
            "aria-label":
              activeMode === "source"
                ? "Markdown source editor"
                : "Live preview editor",
          }),
        ),
      ]);
    });
  });
</script>

<div
  class="contact-markdown-editor markdown-editor-surface"
  data-ui-component="editor"
  data-mira-theme="obsidian contacts"
  bind:this={host}
></div>
{#if error}<p role="alert">{error}</p>{/if}
