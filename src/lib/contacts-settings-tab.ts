import { Notice, PluginSettingTab, Setting, type App } from "@lapis-notes/api";
import type { ContactsPlugin } from "./contacts-plugin";
import type { DefaultFilter } from "./contacts-settings";
import {
  sortOptions,
  type SortDirection,
  type SortKey,
} from "../contacts/contact-list-view";

export class ContactsSettingsTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly contacts: ContactsPlugin,
  ) {
    super(app, contacts);
  }

  display(): void {
    const settings = this.contacts.getSettings();
    this.containerEl.empty();
    const save = (patch: Parameters<ContactsPlugin["updateSettings"]>[0]) =>
      this.contacts
        .updateSettings(patch)
        .catch(
          (error) =>
            new Notice(error instanceof Error ? error.message : String(error)),
        );

    new Setting(this.containerEl)
      .setName("Contacts folder")
      .setDesc(
        "Vault folder holding one Markdown file per person. Existing files stay where they are when you change it.",
      )
      .addText((text) =>
        text
          .setPlaceholder("/contacts")
          .setValue(settings.folder)
          .onChange((folder) => void save({ folder })),
      );

    new Setting(this.containerEl)
      .setName("Reply interval")
      .setDesc("Calendar days until a new follow-up is due.")
      .addText((text) =>
        text
          .setType("number")
          .setValue(String(settings.replyIntervalDays))
          .onChange((value) => {
            if (value.trim() === "") return;
            void save({ replyIntervalDays: Number(value) });
          }),
      );

    new Setting(this.containerEl)
      .setName("Default list")
      .setDesc("The list shown when Contacts opens.")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("all", "All contacts")
          .addOption("favourites", "Favourites")
          .addOption("mine", "I owe a reply")
          .addOption("theirs", "Waiting on them")
          .setValue(settings.defaultFilter)
          .onChange(
            (defaultFilter) =>
              void save({ defaultFilter: defaultFilter as DefaultFilter }),
          ),
      );

    new Setting(this.containerEl)
      .setName("Sort by")
      .setDesc("How the directory is ordered when Contacts opens.")
      .addDropdown((dropdown) => {
        for (const option of sortOptions)
          dropdown.addOption(option.value, option.label);
        return dropdown
          .setValue(settings.sortKey)
          .onChange((sortKey) => void save({ sortKey: sortKey as SortKey }));
      })
      .addDropdown((dropdown) =>
        dropdown
          .addOption("asc", "Ascending")
          .addOption("desc", "Descending")
          .setValue(settings.sortDirection)
          .onChange(
            (sortDirection) =>
              void save({ sortDirection: sortDirection as SortDirection }),
          ),
      );

    new Setting(this.containerEl)
      .setName("Show activity sidebar")
      .setDesc("Open the activity sidebar beside the profile on wide screens.")
      .addToggle((toggle) =>
        toggle
          .setValue(settings.showActivitySidebar)
          .onChange(
            (showActivitySidebar) => void save({ showActivitySidebar }),
          ),
      );
  }
}
