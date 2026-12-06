import { describe, expect, it } from "vitest";
import {
  ContactsSettingsError,
  DEFAULT_CONTACTS_SETTINGS,
  localDate,
  migrateContactsData,
  patchContactsSettings,
} from "./contacts-settings";

describe("contacts settings", () => {
  it("defaults a fresh installation to /contacts and seven days", () => {
    expect(migrateContactsData(null).settings).toMatchObject({
      folder: "/contacts",
      replyIntervalDays: 7,
    });
  });
  it("restores stored values and falls back per invalid field", () => {
    expect(
      migrateContactsData({
        settings: { folder: "people/", replyIntervalDays: 3 },
      }).settings,
    ).toMatchObject({ folder: "/people", replyIntervalDays: 3 });
    expect(
      migrateContactsData({
        settings: { folder: "../x", replyIntervalDays: 3 },
      }).settings,
    ).toEqual({ ...DEFAULT_CONTACTS_SETTINGS, replyIntervalDays: 3 });
  });
  it("rejects folders outside the vault and unusable intervals", () => {
    const base = DEFAULT_CONTACTS_SETTINGS;
    expect(() => patchContactsSettings(base, { folder: "../x" })).toThrow(
      ContactsSettingsError,
    );
    expect(() =>
      patchContactsSettings(base, { replyIntervalDays: -1 }),
    ).toThrow(ContactsSettingsError);
    expect(() =>
      patchContactsSettings(base, { replyIntervalDays: 1.5 }),
    ).toThrow(ContactsSettingsError);
  });
  it("defaults and validates the directory display settings", () => {
    const base = DEFAULT_CONTACTS_SETTINGS;
    expect(base).toMatchObject({
      defaultFilter: "all",
      sortKey: "name",
      sortDirection: "asc",
      showActivitySidebar: true,
    });
    expect(
      patchContactsSettings(base, {
        defaultFilter: "mine",
        sortKey: "nextDue",
        sortDirection: "desc",
        showActivitySidebar: false,
      }),
    ).toMatchObject({
      defaultFilter: "mine",
      sortKey: "nextDue",
      sortDirection: "desc",
      showActivitySidebar: false,
    });
    expect(() =>
      patchContactsSettings(base, { sortKey: "x" as never }),
    ).toThrow(ContactsSettingsError);
    expect(() =>
      patchContactsSettings(base, { defaultFilter: "group/x" as never }),
    ).toThrow(ContactsSettingsError);
    expect(
      migrateContactsData({
        settings: { sortKey: "bad", sortDirection: "desc" },
      }).settings,
    ).toMatchObject({ sortKey: "name", sortDirection: "desc" });
  });
  it("formats the local calendar date", () => {
    expect(localDate(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
    expect(localDate(new Date(2026, 11, 6, 0, 1))).toBe("2026-12-06");
  });
});
