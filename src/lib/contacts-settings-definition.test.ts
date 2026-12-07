import { MemoryVaultAdapter, Vault } from "@lapis-notes/api";
import { describe, expect, it, vi } from "vitest";
import {
  CONTACTS_SETTING_IDS,
  GOOGLE_SETTING_IDS,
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
    google: {
      available: true,
      link: undefined as { account: string; write?: boolean } | undefined,
      busy: false,
      lastSummary: undefined,
      lastSyncedAt: undefined,
      attention: [] as {
        kind: "ambiguous" | "deleted";
        person: string;
        paths: string[];
      }[],
      subscribe: () => () => undefined,
    },
    googleQueue: { entries: [] as unknown[], subscribe: () => () => undefined },
    linkGoogle: vi.fn(async () => ({ tone: "success", message: "Linked." })),
    importGoogle: vi.fn(async () => ({ tone: "success", message: "Done." })),
    unlinkGoogle: vi.fn(async () => ({ tone: "success", message: "Gone." })),
    openGoogleConflicts: vi.fn(async () => undefined),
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
    const all = section.fields ?? [];
    const fields = all.filter((field) => field.type !== "group");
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

  it("shows Google status, pending decisions and enables actions by link state", async () => {
    const plugin = fakePlugin();
    const { section, source } = createContactsSettingsDefinition(plugin);
    const group = section.fields?.find((field) => field.type === "group");
    expect(group?.type === "group" && group.fields.map((f) => f.id)).toEqual(
      Object.values(GOOGLE_SETTING_IDS),
    );
    const fields = group?.type === "group" ? group.fields : [];
    const action = (id: string) =>
      fields.find((field) => field.id === id) as {
        isDisabled(): boolean;
        run(): Promise<{ message: string }>;
      };
    expect(source.get(GOOGLE_SETTING_IDS.status)).toBe(
      "No Google account is linked.",
    );
    expect(action(GOOGLE_SETTING_IDS.link).isDisabled()).toBe(false);
    expect(action(GOOGLE_SETTING_IDS.import).isDisabled()).toBe(true);
    expect(action(GOOGLE_SETTING_IDS.unlink).isDisabled()).toBe(true);
    expect(action(GOOGLE_SETTING_IDS.conflicts).isDisabled()).toBe(true);
    plugin.google.link = { account: "a@example.com", write: true };
    plugin.google.attention = [
      { kind: "ambiguous", person: "people/1", paths: ["a.md", "b.md"] },
      { kind: "deleted", person: "people/2", paths: ["c.md"] },
    ];
    plugin.googleQueue.entries = [{}];
    expect(source.get(GOOGLE_SETTING_IDS.status)).toContain(
      "a@example.com (can edit Google contacts)",
    );
    expect(source.get(GOOGLE_SETTING_IDS.status)).toContain(
      "1 conflict to review",
    );
    expect(source.get(GOOGLE_SETTING_IDS.attention)).toContain(
      "people/1 matches 2 contacts (a.md, b.md)",
    );
    expect(source.get(GOOGLE_SETTING_IDS.attention)).toContain(
      "people/2 was deleted in Google; c.md is kept here.",
    );
    expect(action(GOOGLE_SETTING_IDS.link).isDisabled()).toBe(true);
    expect(action(GOOGLE_SETTING_IDS.import).isDisabled()).toBe(false);
    expect(action(GOOGLE_SETTING_IDS.conflicts).isDisabled()).toBe(false);
    await expect(action(GOOGLE_SETTING_IDS.import).run()).resolves.toEqual({
      tone: "success",
      message: "Done.",
    });
    plugin.google.available = false;
    expect(source.get(GOOGLE_SETTING_IDS.status)).toContain(
      "does not provide Google sign-in",
    );
    expect(action(GOOGLE_SETTING_IDS.link).isDisabled()).toBe(true);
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
