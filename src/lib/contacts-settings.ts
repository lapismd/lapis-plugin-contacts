import { folderPath } from "../contacts/model";
import {
  defaultDirection,
  sortOptions,
  type SortDirection,
  type SortKey,
} from "../contacts/contact-list-view";

export const DEFAULT_FILTERS = ["all", "favourites", "mine", "theirs"] as const;
export type DefaultFilter = (typeof DEFAULT_FILTERS)[number];

export type ContactsSettings = {
  /** Vault folder holding one Markdown file per contact, e.g. `/contacts`. */
  folder: string;
  /** Calendar days until a new follow-up is due. */
  replyIntervalDays: number;
  /** Directory list shown when Contacts opens. */
  defaultFilter: DefaultFilter;
  /** How the directory is ordered when Contacts opens. */
  sortKey: SortKey;
  sortDirection: SortDirection;
  /** Whether the activity sidebar starts open on wide screens. */
  showActivitySidebar: boolean;
};
export type ContactsSettingsPatch = Partial<ContactsSettings>;
/** A linked Google account and what the last import left behind. */
export type GoogleLink = {
  /** The host's connection handle; the host holds the tokens. */
  connectionId: string;
  /** The account that scopes every remote identity. */
  account: string;
  /** The account was linked with permission to edit contacts. */
  write?: boolean;
  state: { syncToken?: string; snapshots: Record<string, string> };
};
export type ContactsPluginData = {
  version: 1;
  settings: ContactsSettings;
  google?: GoogleLink;
};

export const CONTACTS_DATA_VERSION = 1;
export const DEFAULT_CONTACTS_SETTINGS: Readonly<ContactsSettings> = {
  folder: "/contacts",
  replyIntervalDays: 7,
  defaultFilter: "all",
  sortKey: "name",
  sortDirection: defaultDirection.name,
  showActivitySidebar: true,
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

function choice<T extends string>(
  value: unknown,
  allowed: readonly T[],
  what: string,
): T {
  if (!allowed.includes(value as T))
    throw new ContactsSettingsError(`Choose a valid ${what}.`);
  return value as T;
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
    defaultFilter:
      patch.defaultFilter === undefined
        ? current.defaultFilter
        : choice(patch.defaultFilter, DEFAULT_FILTERS, "default list"),
    sortKey:
      patch.sortKey === undefined
        ? current.sortKey
        : choice(
            patch.sortKey,
            sortOptions.map((o) => o.value),
            "sort order",
          ),
    sortDirection:
      patch.sortDirection === undefined
        ? current.sortDirection
        : choice(
            patch.sortDirection,
            ["asc", "desc"] as const,
            "sort direction",
          ),
    showActivitySidebar:
      patch.showActivitySidebar === undefined
        ? current.showActivitySidebar
        : patch.showActivitySidebar === true ||
          (patch.showActivitySidebar === false
            ? false
            : (() => {
                throw new ContactsSettingsError("Choose on or off.");
              })()),
  };
}

/** Reads stored plugin data, falling back per field to the defaults. */
export function migrateContactsData(raw: unknown): ContactsPluginData {
  const stored =
    raw && typeof raw === "object"
      ? ((raw as { settings?: Partial<ContactsSettings> }).settings ?? {})
      : {};
  let settings = { ...DEFAULT_CONTACTS_SETTINGS };
  for (const key of Object.keys(
    DEFAULT_CONTACTS_SETTINGS,
  ) as (keyof ContactsSettings)[]) {
    try {
      settings = patchContactsSettings(settings, { [key]: stored[key] });
    } catch {
      // Keep the default for an invalid or missing field.
    }
  }
  const google = readGoogleLink((raw as { google?: unknown } | null)?.google);
  return {
    version: CONTACTS_DATA_VERSION,
    settings,
    ...(google && { google }),
  };
}

function readGoogleLink(value: unknown): GoogleLink | undefined {
  if (!value || typeof value !== "object") return undefined;
  const link = value as Partial<GoogleLink>;
  if (typeof link.connectionId !== "string" || !link.connectionId)
    return undefined;
  if (typeof link.account !== "string" || !link.account) return undefined;
  const state = link.state;
  const snapshots: Record<string, string> = {};
  for (const [path, text] of Object.entries(state?.snapshots ?? {}))
    if (typeof text === "string") snapshots[path] = text;
  return {
    connectionId: link.connectionId,
    account: link.account,
    ...(link.write === true && { write: true }),
    state: {
      ...(typeof state?.syncToken === "string" && {
        syncToken: state.syncToken,
      }),
      snapshots,
    },
  };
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
