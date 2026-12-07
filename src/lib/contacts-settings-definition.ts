import type { PluginSettingsDefinition, TFolder } from "@lapis-notes/api";
import type { ContactsPlugin } from "./contacts-plugin";
import { attentionText, googleStatusText } from "./google/google-status";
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

export const GOOGLE_SETTING_IDS = {
  status: "contacts.google.status",
  attention: "contacts.google.attention",
  link: "contacts.google.link",
  linkWrite: "contacts.google.linkWrite",
  import: "contacts.google.import",
  conflicts: "contacts.google.conflicts",
  unlink: "contacts.google.unlink",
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

/** Vault folders matching a typed query, in settings form (`/contacts`). */
export function suggestVaultFolders(
  folders: readonly TFolder[],
  query: string,
): { value: string }[] {
  const needle = query.trim().replace(/^\/+/, "").toLowerCase();
  return vaultFolderValues(folders)
    .filter((value) => value.toLowerCase().includes(needle))
    .map((value) => ({ value }));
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
          // Editable text with vault-folder suggestions under the field.
          filePicker: {
            kind: "folder",
            suggest: (query: string) =>
              suggestVaultFolders(plugin.app.vault.getAllFolders(true), query),
          },
        },
        {
          id: CONTACTS_SETTING_IDS.replyIntervalDays,
          type: "integer",
          title: "Reply interval",
          description: "Calendar days until a new follow-up is due.",
          default: D.replyIntervalDays,
          minimum: 1,
          // Stored as whole days; weeks is only a display unit.
          quantity: {
            units: [
              { id: "days", label: "days", numerator: 1 },
              { id: "weeks", label: "weeks", numerator: 7 },
            ],
            preferredUnit: "days",
            slider: true,
            sliderMax: 90,
          },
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
        {
          id: "contacts.google",
          type: "group",
          title: "Google contacts",
          description:
            "Import people from a Google account. Your notes, tags and follow-ups stay in this vault.",
          fields: [
            {
              id: GOOGLE_SETTING_IDS.status,
              type: "output",
              presentation: "status",
              title: "Google account",
            },
            {
              id: GOOGLE_SETTING_IDS.attention,
              type: "output",
              presentation: "text",
              layout: "full-width",
              title: "Needs your decision",
              description:
                "Imported people that were not changed because they match several contacts or were deleted in Google.",
              emptyLabel: "Nothing is waiting.",
            },
            {
              id: GOOGLE_SETTING_IDS.link,
              type: "action",
              title: "Link account",
              description: "Sign in with Google to import contacts.",
              label: "Link Google account",
              icon: "link",
              isDisabled: () =>
                !plugin.google.available || plugin.google.link !== undefined,
              run: () => plugin.linkGoogle(false),
            },
            {
              id: GOOGLE_SETTING_IDS.linkWrite,
              type: "action",
              title: "Link and allow edits",
              description:
                "Also send local edits to Google fields back to Google.",
              label: "Link and allow edits",
              variant: "outline",
              isDisabled: () =>
                !plugin.google.available || plugin.google.link !== undefined,
              run: () => plugin.linkGoogle(true),
            },
            {
              id: GOOGLE_SETTING_IDS.import,
              type: "action",
              title: "Import now",
              label: "Import Google contacts",
              icon: "refresh-cw",
              isDisabled: () => plugin.google.link === undefined,
              isBusy: () => plugin.google.busy,
              run: () => plugin.importGoogle(),
            },
            {
              id: GOOGLE_SETTING_IDS.conflicts,
              type: "action",
              title: "Conflicts",
              description: "Compare local and Google values side by side.",
              label: "Review conflicts",
              variant: "outline",
              isDisabled: () => plugin.googleQueue.entries.length === 0,
              run: async () => {
                await plugin.openGoogleConflicts();
              },
            },
            {
              id: GOOGLE_SETTING_IDS.unlink,
              type: "action",
              title: "Unlink account",
              description:
                "Revoke access and forget the import state. Contacts already imported stay in the vault.",
              label: "Unlink Google account",
              variant: "destructive",
              isDisabled: () => plugin.google.link === undefined,
              run: () => plugin.unlinkGoogle(),
            },
          ],
        },
      ],
    },
    source: {
      get: (id) => {
        if (id === GOOGLE_SETTING_IDS.status)
          return googleStatusText({
            available: plugin.google.available,
            link: plugin.google.link,
            busy: plugin.google.busy,
            summary: plugin.google.lastSummary,
            conflicts: plugin.googleQueue.entries.length,
            syncedAt: plugin.google.lastSyncedAt,
          });
        if (id === GOOGLE_SETTING_IDS.attention)
          return attentionText(plugin.google.attention);
        const key = keyById.get(id);
        return key ? plugin.getSettings()[key] : undefined;
      },
      // A rejected update surfaces as that field's error in the settings UI.
      set: async (id, value) => {
        const key = keyById.get(id);
        if (!key) return;
        await plugin.updateSettings({ [key]: value });
      },
      subscribe: (listener) => {
        const stops = [
          plugin.subscribeSettings(() => listener()),
          plugin.google.subscribe(() => listener()),
          plugin.googleQueue.subscribe(() => listener()),
        ];
        return () => stops.forEach((stop) => stop());
      },
    },
  };
}
