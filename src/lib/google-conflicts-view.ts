import { View, type WorkspaceLeaf } from "@lapis-notes/api";
import { mount, unmount } from "svelte";
import GoogleConflictsHost from "../contacts/GoogleConflictsHost.svelte";
import type { GoogleConflictQueue } from "./google/conflict-queue";

export const GOOGLE_CONFLICTS_VIEW_TYPE = "contacts-google-conflicts";

export class GoogleConflictsView extends View {
  private component: Record<string, unknown> | null = null;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly queue: GoogleConflictQueue,
  ) {
    super(leaf);
  }

  getViewType() {
    return GOOGLE_CONFLICTS_VIEW_TYPE;
  }
  getDisplayText() {
    return "Google sync conflicts";
  }
  getIcon() {
    return "git-merge";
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
    this.component = mount(GoogleConflictsHost, {
      target: this.containerEl,
      props: { queue: this.queue },
    });
  }

  onunload(): void {
    if (this.component) void unmount(this.component);
    this.component = null;
  }
}
