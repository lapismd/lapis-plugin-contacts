import type { App } from "@lapis-notes/api";

export type ContactEditorMode = "live-preview" | "source";
/** An App whose Markdown extensions drive the editor, and how to release it. */
export type MarkdownSession = { app: App; dispose: () => Promise<void> };
export type OpenMarkdownSession = () => Promise<MarkdownSession>;
