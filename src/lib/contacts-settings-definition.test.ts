import { MemoryVaultAdapter, Vault } from "@lapis-notes/api";
import { describe, expect, it, vi } from "vitest";
import {
  CONTACTS_SETTING_IDS,
  createContactsSettingsDefinition,
  suggestVaultFolders,
  vaultFolderValues,
} from "./contacts-settings-definition";
import {
  DEFAULT_CONTACTS_SETTINGS,
  type ContactsSettings,
} from "./contacts-settings";
import type { ContactsPlugin } from "./contacts-plugin";

function fakePlugin() {
  let settings: ContactsSettings = { ...DEFAULT_CONTACTS_SETTINGS };
  const listeners = new Set<(settings: ContactsSettings) => void>();
  const plugin = {
    manifest: { id: "contacts" },
    app: {},
    getSettings: () => settings,
    updateSettings: vi.fn(async (patch: Partial<ContactsSettings>) => {
      if (patch.folder === "../x")
        throw new Error("Choose a folder inside the vault.");
      settings = { ...settings, ...patch };
      for (const listener of listeners) listener(settings);
    }),
    subscribeSettings: (listener: (settings: ContactsSettings) => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return plugin as unknown as ContactsPlugin & typeof plugin;
}

describe("contacts settings definition", () => {
  it("declares every setting as a typed field, with a folder picker", () => {
    const { section } = createContactsSettingsDefinition(fakePlugin());
    const fields = section.fields ?? [];
    expect(fields.map((field) => field.id)).toEqual(
      Object.values(CONTACTS_SETTING_IDS),
    );
    const folder = fields.find(
      (field) => field.id === CONTACTS_SETTING_IDS.folder,
    );
    expect(folder).toMatchObject({ type: "string", default: "/contacts" });
    expect(folder?.type === "string" && folder.filePicker).toMatchObject({
      kind: "folder",
    });
    for (const field of fields)
      expect("default" in field ? field.default : undefined).toBe(
        DEFAULT_CONTACTS_SETTINGS[
          Object.entries(CONTACTS_SETTING_IDS).find(
            ([, id]) => id === field.id,
          )![0] as keyof ContactsSettings
        ],
      );
  });

  it("reads, writes and observes the plugin's settings", async () => {
    const plugin = fakePlugin();
    const { source } = createContactsSettingsDefinition(plugin);
    const seen = vi.fn();
    const stop = source.subscribe(seen);
    expect(source.get(CONTACTS_SETTING_IDS.replyIntervalDays)).toBe(7);
    await source.set(CONTACTS_SETTING_IDS.replyIntervalDays, 3);
    expect(plugin.getSettings().replyIntervalDays).toBe(3);
    expect(seen).toHaveBeenCalledTimes(1);
    stop();
    await source.set(CONTACTS_SETTING_IDS.sortKey, "nextDue");
    expect(seen).toHaveBeenCalledTimes(1);
    expect(source.get("other.field")).toBeUndefined();
  });

  it("rejects an invalid folder so the field can show the error", async () => {
    const { source } = createContactsSettingsDefinition(fakePlugin());
    await expect(
      source.set(CONTACTS_SETTING_IDS.folder, "../x"),
    ).rejects.toThrow("inside the vault");
  });

  it("offers vault folders as settings values, root included", async () => {
    const vault = new Vault(
      new MemoryVaultAdapter(
        { "contacts/a.md": "x", "people/b.md": "y" },
        { name: "Test", vaultId: "folders-" + crypto.randomUUID() },
      ),
    );
    await vault.load();
    expect(vaultFolderValues(vault.getAllFolders(true))).toEqual([
      "/",
      "/contacts",
      "/people",
    ]);
  });

  it("filters folder suggestions by what was typed", async () => {
    const vault = new Vault(
      new MemoryVaultAdapter(
        { "contacts/a.md": "x", "people/work/b.md": "y" },
        { name: "Test", vaultId: "suggest-" + crypto.randomUUID() },
      ),
    );
    await vault.load();
    const folders = vault.getAllFolders(true);
    expect(suggestVaultFolders(folders, "").length).toBe(4);
    expect(suggestVaultFolders(folders, "/WORK")).toEqual([
      { value: "/people/work" },
    ]);
    expect(suggestVaultFolders(folders, "zzz")).toEqual([]);
  });
});
