import { View, type App, type WorkspaceLeaf } from "@lapis-notes/api";
import { mount, unmount } from "svelte";
import type { ContactsStore } from "../contacts/model";
import type { OpenMarkdownSession } from "../contacts/markdown-session-types";
import {
  DEFAULT_CONTACTS_SETTINGS,
  type ContactsSettings,
} from "./contacts-settings";
import ContactsShell from "../contacts/ContactsShell.svelte";

export const CONTACTS_VIEW_TYPE = "contacts";
const REVEAL_PATH_COMMAND = "lapis-file-explorer:reveal-path";

/** The host owns the App, so the editor borrows it and releases nothing. */
export function hostMarkdownSession(app: App): OpenMarkdownSession {
  return async () => ({ app, dispose: async () => {} });
}

/** Reads tag suggestions from the host metadata index, including other notes. */
export function hostVaultTags(app: App) {
  return async () => {
    const facets = await app.metadataCache.queryFacets({
      kind: "tag",
      limit: 10000,
    });
    return facets.flatMap((row) =>
      typeof row.value === "string" ? [row.value.replace(/^#/, "")] : [],
    );
  };
}

export class ContactsView extends View {
  private component: Record<string, unknown> | null = null;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly store: ContactsStore,
    private readonly settings: () => ContactsSettings = () => ({
      ...DEFAULT_CONTACTS_SETTINGS,
    }),
  ) {
    super(leaf);
  }

  getViewType() {
    return CONTACTS_VIEW_TYPE;
  }
  getDisplayText() {
    return "Contacts";
  }
  getIcon() {
    return "contact";
  }
  protected onOpen(): Promise<void> {
    return Promise.resolve();
  }
  protected onClose(): Promise<void> {
    return Promise.resolve();
  }

  onload(): void {
    Object.assign(this.containerEl.style, {
      width: "100%",
      height: "100%",
      minHeight: "0",
      overflow: "hidden",
    });
    const app = this.app;
    this.component = mount(ContactsShell, {
      target: this.containerEl,
      props: {
        store: this.store,
        embedded: true,
        startFilter: this.settings().defaultFilter,
        startSort: {
          key: this.settings().sortKey,
          direction: this.settings().sortDirection,
        },
        startActivityOpen: this.settings().showActivitySidebar,
        openMarkdownSession: hostMarkdownSession(app),
        readVaultTags: hostVaultTags(app),
        revealPath: (path: string) =>
          void app.commands.executeCommand(REVEAL_PATH_COMMAND, path),
      },
    }) as Record<string, unknown>;
  }

  onunload(): void {
    if (this.component) void unmount(this.component);
    this.component = null;
  }
}
