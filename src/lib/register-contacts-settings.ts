import { Notice } from "@lapis-notes/api";
import { getWorkspaceHostBinding } from "@lapis-notes/api/workspace-host";
import type { ContactsPlugin } from "./contacts-plugin";
import {
  DEFAULT_CONTACTS_SETTINGS as D,
  type ContactsSettings,
} from "./contacts-settings";

export const CONTACTS_SETTING_IDS = {
  folder: "contacts.folder",
  replyIntervalDays: "contacts.replyIntervalDays",
  defaultFilter: "contacts.defaultFilter",
  sortKey: "contacts.sortKey",
  sortDirection: "contacts.sortDirection",
  showActivitySidebar: "contacts.showActivitySidebar",
} as const;
const keys = Object.keys(CONTACTS_SETTING_IDS) as (keyof ContactsSettings)[];

/** Shows the same settings in the workspace Settings view, when a host provides one. */
export function registerContactsWorkspaceSettings(plugin: ContactsPlugin) {
  let binding: ReturnType<typeof getWorkspaceHostBinding>;
  try {
    binding = getWorkspaceHostBinding(plugin.app.workspace);
  } catch {
    return;
  }
  const controller = binding.controller.settings;
  plugin.register(
    binding.controller.registerSettingsSection({
      id: "contacts",
      title: "Contacts",
      description: "Where contacts live and how the directory opens.",
      icon: "contact",
      order: 47,
      navigationGroupId: "core-plugins",
      sourcePluginId: plugin.id,
      fields: [
        {
          id: CONTACTS_SETTING_IDS.folder,
          type: "string",
          title: "Contacts folder",
          description:
            "Vault folder holding one Markdown file per person. Existing files stay put when you change it.",
          default: D.folder,
        },
        {
          id: CONTACTS_SETTING_IDS.replyIntervalDays,
          type: "number",
          title: "Reply interval",
          description: "Calendar days until a new follow-up is due.",
          default: D.replyIntervalDays,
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
    }),
  );

  let syncing = false;
  const toController = (settings: ContactsSettings) => {
    syncing = true;
    for (const key of keys)
      controller.update(CONTACTS_SETTING_IDS[key], settings[key]);
    syncing = false;
  };
  toController(plugin.getSettings());
  const ids = new Set<string>(Object.values(CONTACTS_SETTING_IDS));
  const changeRef = controller.on("change", (event) => {
    if (syncing || typeof event.id !== "string" || !ids.has(event.id)) return;
    const values = controller.getSnapshot().values;
    const patch: Record<string, unknown> = {};
    for (const key of keys) patch[key] = values[CONTACTS_SETTING_IDS[key]];
    void plugin.updateSettings(patch).catch((error) => {
      toController(plugin.getSettings());
      new Notice(
        error instanceof Error
          ? error.message
          : "Unable to update Contacts settings.",
      );
    });
  });
  plugin.register(() => controller.offref(changeRef));
  plugin.register(plugin.subscribeSettings(toController));
}
