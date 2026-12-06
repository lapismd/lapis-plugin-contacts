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
} from "./contacts-settings";
import { createContactsSettingsDefinition } from "./contacts-settings-definition";
import { CONTACTS_VIEW_TYPE, ContactsView } from "./contacts-view";
import { VaultContacts } from "./vault-contacts";

export const CONTACTS_PLUGIN_ID = "contacts";

const MANIFEST: PluginManifest = {
  id: CONTACTS_PLUGIN_ID,
  name: "Contacts",
  version: "0.1.0",
  minAppVersion: "0.0.1",
  description: "Markdown-first contact directory and follow-ups.",
  author: "Lapis Notes",
};

export class ContactsPlugin extends Plugin {
  readonly store: VaultContacts;
  private clockSource: () => Date = () => new Date();
  private data: ContactsPluginData = migrateContactsData(null);
  private saveQueue: Promise<void> = Promise.resolve();
  private readonly listeners = new Set<(settings: ContactsSettings) => void>();
  private dateTimer: ReturnType<typeof setTimeout> | null = null;
  private lastDate = "";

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
