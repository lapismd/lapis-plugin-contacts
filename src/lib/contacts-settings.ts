import { folderPath } from "../contacts/model";

export type ContactsSettings = {
  /** Vault folder holding one Markdown file per contact, e.g. `/contacts`. */
  folder: string;
  /** Calendar days until a new follow-up is due. */
  replyIntervalDays: number;
};
export type ContactsSettingsPatch = Partial<ContactsSettings>;
export type ContactsPluginData = { version: 1; settings: ContactsSettings };

export const CONTACTS_DATA_VERSION = 1;
export const DEFAULT_CONTACTS_SETTINGS: Readonly<ContactsSettings> = {
  folder: "/contacts",
  replyIntervalDays: 7,
};

export class ContactsSettingsError extends Error {
  override name = "ContactsSettingsError";
}

export function validateReplyInterval(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > 3650
  )
    throw new ContactsSettingsError(
      "Choose a reply interval from 0 to 3650 days.",
    );
  return value;
}

export function validateFolder(value: unknown): string {
  if (typeof value !== "string")
    throw new ContactsSettingsError("Choose a folder inside the vault.");
  try {
    return "/" + folderPath(value);
  } catch (error) {
    throw new ContactsSettingsError((error as Error).message);
  }
}

export function patchContactsSettings(
  current: ContactsSettings,
  patch: ContactsSettingsPatch,
): ContactsSettings {
  return {
    folder:
      patch.folder === undefined
        ? current.folder
        : validateFolder(patch.folder),
    replyIntervalDays:
      patch.replyIntervalDays === undefined
        ? current.replyIntervalDays
        : validateReplyInterval(patch.replyIntervalDays),
  };
}

/** Reads stored plugin data, falling back per field to the defaults. */
export function migrateContactsData(raw: unknown): ContactsPluginData {
  const stored =
    raw && typeof raw === "object"
      ? ((raw as { settings?: Partial<ContactsSettings> }).settings ?? {})
      : {};
  let settings = { ...DEFAULT_CONTACTS_SETTINGS };
  for (const key of ["folder", "replyIntervalDays"] as const) {
    try {
      settings = patchContactsSettings(settings, { [key]: stored[key] });
    } catch {
      // Keep the default for an invalid or missing field.
    }
  }
  return { version: CONTACTS_DATA_VERSION, settings };
}

/** The local calendar date as `YYYY-MM-DD`. */
export function localDate(date: Date): string {
  const part = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

export const cloneSettings = (
  settings: ContactsSettings,
): ContactsSettings => ({
  ...settings,
});
