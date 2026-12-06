import {
  FuzzySuggestModal,
  type App,
  type PluginSettingsDefinition,
  type TFolder,
} from "@lapis-notes/api";
import type { ContactsPlugin } from "./contacts-plugin";
import {
  DEFAULT_CONTACTS_SETTINGS as D,
  type ContactsSettings,
} from "./contacts-settings";

export const CONTACTS_SETTINGS_SECTION_ID = "contacts";

/** Field ids are the setting keys under one section, so the key is the id. */
export const CONTACTS_SETTING_IDS = {
  folder: "contacts.folder",
  replyIntervalDays: "contacts.replyIntervalDays",
  defaultFilter: "contacts.defaultFilter",
  sortKey: "contacts.sortKey",
  sortDirection: "contacts.sortDirection",
  showActivitySidebar: "contacts.showActivitySidebar",
} as const;

const keyById = new Map<string, keyof ContactsSettings>(
  (
    Object.entries(CONTACTS_SETTING_IDS) as [keyof ContactsSettings, string][]
  ).map(([key, id]) => [id, key]),
);

/** Vault folders as settings store them: `/contacts`, with the root as `/`. */
export function vaultFolderValues(folders: readonly TFolder[]): string[] {
  return folders
    .map((folder) => (folder.path === "/" ? "/" : "/" + folder.path))
    .sort((a, b) => a.localeCompare(b));
}

class FolderPickerModal extends FuzzySuggestModal<string> {
  private chosen = false;

  constructor(
    app: App,
    private readonly choices: string[],
    private readonly done: (folder: string | null) => void,
  ) {
    super(app);
    this.setPlaceholder("Choose the folder that holds your contacts");
  }

  getItems(): string[] {
    return this.choices;
  }

  getItemText(folder: string): string {
    return folder;
  }

  onChooseItem(folder: string): void {
    this.chosen = true;
    this.done(folder);
  }

  override onClose(): void {
    super.onClose();
    // Selection fires after close, so settle a dismissal on the next tick.
    setTimeout(() => {
      if (!this.chosen) this.done(null);
    });
  }
}

/** Lets the user pick an existing vault folder; resolves null when dismissed. */
export function pickVaultFolder(app: App): Promise<string | null> {
  return new Promise((resolve) => {
    new FolderPickerModal(
      app,
      vaultFolderValues(app.vault.getAllFolders(true)),
      resolve,
    ).open();
  });
}

/**
 * The one declarative description of the Contacts settings. Workspace Settings
 * and the legacy plugin tab both render it; the plugin keeps ownership of the
 * values and their validation.
 */
export function createContactsSettingsDefinition(
  plugin: ContactsPlugin,
): PluginSettingsDefinition {
  return {
    section: {
      id: CONTACTS_SETTINGS_SECTION_ID,
      title: "Contacts",
      description: "Where contacts live and how the directory opens.",
      icon: "contact",
      order: 47,
      navigationGroupId: "core-plugins",
      sourcePluginId: plugin.manifest.id,
      fields: [
        {
          id: CONTACTS_SETTING_IDS.folder,
          type: "string",
          title: "Contacts folder",
          description:
            "Vault folder holding one Markdown file per person. Existing files stay put when you change it.",
          default: D.folder,
          placeholder: D.folder,
          // The field stays editable text; the chooser only fills it in.
          filePicker: {
            label: "Choose folder",
            browse: () => pickVaultFolder(plugin.app),
          },
        },
        {
          id: CONTACTS_SETTING_IDS.replyIntervalDays,
          type: "integer",
          title: "Reply interval",
          description: "Calendar days until a new follow-up is due.",
          default: D.replyIntervalDays,
          minimum: 1,
        },
        {
          id: CONTACTS_SETTING_IDS.defaultFilter,
          type: "enum",
          title: "Default list",
          description: "The list shown when Contacts opens.",
          default: D.defaultFilter,
          options: [
            { value: "all", label: "All contacts" },
            { value: "favourites", label: "Favourites" },
            { value: "mine", label: "I owe a reply" },
            { value: "theirs", label: "Waiting on them" },
          ],
        },
        {
          id: CONTACTS_SETTING_IDS.sortKey,
          type: "enum",
          title: "Sort by",
          description: "How the directory is ordered when Contacts opens.",
          default: D.sortKey,
          options: [
            { value: "name", label: "Name" },
            { value: "lastContact", label: "Last contacted" },
            { value: "nextDue", label: "Next due" },
            { value: "pending", label: "Pending replies" },
          ],
        },
        {
          id: CONTACTS_SETTING_IDS.sortDirection,
          type: "enum",
          title: "Sort direction",
          description: "Ascending or descending.",
          default: D.sortDirection,
          options: [
            { value: "asc", label: "Ascending" },
            { value: "desc", label: "Descending" },
          ],
        },
        {
          id: CONTACTS_SETTING_IDS.showActivitySidebar,
          type: "boolean",
          title: "Show activity sidebar",
          description:
            "Open the activity sidebar beside the profile on wide screens.",
          default: D.showActivitySidebar,
        },
      ],
    },
    source: {
      get: (id) => {
        const key = keyById.get(id);
        return key ? plugin.getSettings()[key] : undefined;
      },
      // A rejected update surfaces as that field's error in the settings UI.
      set: async (id, value) => {
        const key = keyById.get(id);
        if (!key) return;
        await plugin.updateSettings({ [key]: value });
      },
      subscribe: (listener) => plugin.subscribeSettings(() => listener()),
    },
  };
}
