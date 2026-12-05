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
    expect(migrateContactsData(null).settings).toEqual({
      folder: "/contacts",
      replyIntervalDays: 7,
    });
  });
  it("restores stored values and falls back per invalid field", () => {
    expect(
      migrateContactsData({
        settings: { folder: "people/", replyIntervalDays: 3 },
      }).settings,
    ).toEqual({ folder: "/people", replyIntervalDays: 3 });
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
  it("formats the local calendar date", () => {
    expect(localDate(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
    expect(localDate(new Date(2026, 11, 6, 0, 1))).toBe("2026-12-06");
  });
});
