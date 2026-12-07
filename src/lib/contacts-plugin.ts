import {
  DeclarativePluginSettingTab,
  Plugin,
  type App,
  type PluginManifest,
  type WorkspaceLeaf,
} from "@lapis-notes/api";
import {
  cloneSettings,
  localDate,
  migrateContactsData,
  patchContactsSettings,
  type ContactsPluginData,
  type ContactsSettings,
  type ContactsSettingsPatch,
  type GoogleLink,
} from "./contacts-settings";
import { createContactsSettingsDefinition } from "./contacts-settings-definition";
import { CONTACTS_VIEW_TYPE, ContactsView } from "./contacts-view";
import { VaultContacts } from "./vault-contacts";
import { GoogleConflictQueue } from "./google/conflict-queue";
import { GoogleSync } from "./google/google-sync";
import { vaultContactFiles } from "./google/vault-contact-files";
import {
  GOOGLE_CONFLICTS_VIEW_TYPE,
  GoogleConflictsView,
} from "./google-conflicts-view";

export const CONTACTS_PLUGIN_ID = "contacts";

const MANIFEST: PluginManifest = {
  id: CONTACTS_PLUGIN_ID,
  name: "Contacts",
  version: "0.1.0",
  minAppVersion: "0.0.1",
  description: "Markdown-first contact directory and follow-ups.",
  author: "Lapis Notes",
  optionalCapabilities: ["plugin:oauth"],
};

export class ContactsPlugin extends Plugin {
  readonly store: VaultContacts;
  private clockSource: () => Date = () => new Date();
  private data: ContactsPluginData = migrateContactsData(null);
  private saveQueue: Promise<void> = Promise.resolve();
  private readonly listeners = new Set<(settings: ContactsSettings) => void>();
  private dateTimer: ReturnType<typeof setTimeout> | null = null;
  private lastDate = "";
  readonly googleQueue: GoogleConflictQueue;
  readonly google: GoogleSync;

  constructor(app: App, manifest: PluginManifest = MANIFEST) {
    super(app, manifest);
    this.store = new VaultContacts(
      app.vault,
      () => localDate(this.clockSource()),
      ({ path, message }) =>
        app.notifications.notify({
          title: "Contact could not be read",
          message: `${path}: ${message}`,
          severity: "warning",
          source: CONTACTS_PLUGIN_ID,
        }),
    );
    const files = vaultContactFiles(app.vault, this.store);
    this.googleQueue = new GoogleConflictQueue(files, {
      get: () => this.data.google?.state ?? { snapshots: {} },
      set: async (state) => {
        const link = this.data.google;
        if (link) await this.saveGoogleLink({ ...link, state });
      },
    });
    this.google = new GoogleSync({
      // `plugin.oauth` throws when the host does not admit the capability.
      oauth: () => {
        try {
          return this.oauth;
        } catch {
          return undefined;
        }
      },
      files,
      folder: () => this.data.settings.folder,
      link: () => this.data.google,
      saveLink: (link) => this.saveGoogleLink(link),
      queue: this.googleQueue,
    });
  }

  private async saveGoogleLink(link: GoogleLink | undefined): Promise<void> {
    const { google: _previous, ...rest } = this.data;
    this.data = { ...rest, ...(link && { google: link }) };
    const snapshot = structuredClone(this.data);
    this.saveQueue = this.saveQueue
      .catch(() => undefined)
      .then(() => this.saveData(snapshot));
    await this.saveQueue;
  }

  private notice(message: string) {
    this.app.notifications.notify({
      title: "Google contacts",
      message,
      severity: "info",
      source: CONTACTS_PLUGIN_ID,
    });
  }

  private async runGoogle(action: () => Promise<string>) {
    const result = await this.googleAction(action);
    this.app.notifications.notify({
      title: "Google contacts",
      message: result.message,
      severity: result.tone === "success" ? "info" : "warning",
      source: CONTACTS_PLUGIN_ID,
    });
  }

  /** Run a Google action and report it as a settings result instead of throwing. */
  async googleAction(
    action: () => Promise<string>,
  ): Promise<{ tone: "success" | "error"; message: string }> {
    try {
      return { tone: "success", message: await action() };
    } catch (error) {
      return {
        tone: "error",
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }

  linkGoogle(write: boolean) {
    return this.googleAction(async () => {
      const link = await this.google.connect({ write });
      return write
        ? `Linked ${link.account}; local edits to Google fields will be sent.`
        : `Linked ${link.account}.`;
    });
  }

  importGoogle() {
    return this.googleAction(async () => {
      const s = await this.google.sync();
      return `${s.created} new, ${s.merged} updated, ${s.pushed} sent, ${s.conflicts} to review.`;
    });
  }

  unlinkGoogle() {
    return this.googleAction(async () => {
      await this.google.disconnect();
      return "Google account unlinked.";
    });
  }

  async openGoogleConflicts(): Promise<void> {
    const leaf =
      this.app.workspace.getLeavesOfType(GOOGLE_CONFLICTS_VIEW_TYPE)[0] ??
      this.app.workspace.getLeaf();
    if (leaf.view.getViewType() !== GOOGLE_CONFLICTS_VIEW_TYPE)
      await leaf.setViewState({
        type: GOOGLE_CONFLICTS_VIEW_TYPE,
        active: true,
      });
    this.app.workspace.activeLeaf = leaf;
    await this.app.workspace.revealLeaf(leaf);
  }

  /** The clock deadlines are judged against; tests advance it explicitly. */
  get clock(): () => Date {
    return this.clockSource;
  }
  set clock(clock: () => Date) {
    this.clockSource = clock;
    this.refreshDate();
  }

  async onload(): Promise<void> {
    this.data = migrateContactsData(await this.loadData());
    const { folder, replyIntervalDays } = this.data.settings;
    this.store.configure(folder, replyIntervalDays);
    this.register(await this.store.start());
    this.registerView(
      CONTACTS_VIEW_TYPE,
      (leaf: WorkspaceLeaf) =>
        new ContactsView(leaf, this.store, () => this.getSettings()),
    );
    this.registerView(
      GOOGLE_CONFLICTS_VIEW_TYPE,
      (leaf: WorkspaceLeaf) => new GoogleConflictsView(leaf, this.googleQueue),
    );
    this.addCommand({
      id: "google-link",
      name: "Link Google account",
      callback: () =>
        void this.runGoogle(async () => {
          const link = await this.google.connect();
          return `Linked ${link.account}.`;
        }),
    });
    this.addCommand({
      id: "google-link-write",
      name: "Link Google account and allow edits",
      callback: () =>
        void this.runGoogle(async () => {
          const link = await this.google.connect({ write: true });
          return `Linked ${link.account}; local edits to Google fields will be sent.`;
        }),
    });
    this.addCommand({
      id: "google-sync",
      name: "Import Google contacts",
      callback: () =>
        void this.runGoogle(async () => {
          const s = await this.google.sync();
          return `${s.created} new, ${s.merged} updated, ${s.pushed} sent, ${s.conflicts} to review.`;
        }),
    });
    this.addCommand({
      id: "google-unlink",
      name: "Unlink Google account",
      callback: () =>
        void this.runGoogle(async () => {
          await this.google.disconnect();
          return "Google account unlinked.";
        }),
    });
    this.addCommand({
      id: "google-conflicts",
      name: "Review Google sync conflicts",
      callback: () => void this.openGoogleConflicts(),
    });
    this.addCommand({
      id: "open",
      name: "Open contacts",
      callback: () => void this.openContacts(),
    });
    this.addRibbonIcon(
      "contact",
      "Open Contacts",
      () => void this.openContacts(),
    );
    const settings = createContactsSettingsDefinition(this);
    this.addSettingTab(
      new DeclarativePluginSettingTab(this.app, this, settings),
    );
    // Hosts without a workspace settings surface keep only the plugin tab.
    try {
      this.registerSettingsSection(settings);
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== "Workspace host binding is not initialized"
      )
        throw error;
    }

    this.lastDate = this.store.today;
    if (typeof document !== "undefined")
      this.registerDomEvent(document, "visibilitychange", () => {
        if (document.visibilityState === "visible") this.refreshDate();
      });
    if (typeof window !== "undefined") {
      this.registerDomEvent(window, "focus", () => this.refreshDate());
      this.registerDomEvent(window, "pageshow", () => this.refreshDate());
    }
    this.scheduleDateRefresh();
    this.register(() => {
      if (this.dateTimer) clearTimeout(this.dateTimer);
      this.dateTimer = null;
    });
  }

  /** Refreshes last-contact and overdue labels once the local date changes. */
  refreshDate(): void {
    const today = this.store.today;
    if (today === this.lastDate) return;
    this.lastDate = today;
    this.store.notify();
  }

  private scheduleDateRefresh(): void {
    if (this.dateTimer) clearTimeout(this.dateTimer);
    const now = this.clockSource();
    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );
    const delay = Math.max(1, tomorrow.getTime() - now.getTime() + 50);
    this.dateTimer = setTimeout(() => {
      this.dateTimer = null;
      this.refreshDate();
      this.scheduleDateRefresh();
    }, delay);
  }

  getSettings(): ContactsSettings {
    return cloneSettings(this.data.settings);
  }

  async updateSettings(patch: ContactsSettingsPatch): Promise<void> {
    const settings = patchContactsSettings(this.data.settings, patch);
    this.data = { ...this.data, settings };
    const snapshot: ContactsPluginData = {
      ...this.data,
      settings: this.getSettings(),
    };
    this.saveQueue = this.saveQueue
      .catch(() => undefined)
      .then(() => this.saveData(snapshot));
    await this.saveQueue;
    await this.store.apply(settings.folder, settings.replyIntervalDays);
    for (const listener of this.listeners) listener(this.getSettings());
  }

  subscribeSettings(listener: (settings: ContactsSettings) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async openContacts(): Promise<void> {
    const leaf =
      this.app.workspace.getLeavesOfType(CONTACTS_VIEW_TYPE)[0] ??
      this.app.workspace.getLeaf();
    if (leaf.view.getViewType() !== CONTACTS_VIEW_TYPE)
      await leaf.setViewState({ type: CONTACTS_VIEW_TYPE, active: true });
    this.app.workspace.activeLeaf = leaf;
    await this.app.workspace.revealLeaf(leaf);
  }
}

export default ContactsPlugin;
