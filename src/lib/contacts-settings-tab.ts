import { Notice, PluginSettingTab, Setting, type App } from "@lapis-notes/api";
import type { ContactsPlugin } from "./contacts-plugin";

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
  }
}
