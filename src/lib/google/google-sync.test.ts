import type { PluginOAuth } from "@lapis-notes/api";
import { describe, expect, it, vi } from "vitest";
import type { GoogleLink } from "../contacts-settings";
import { GoogleConflictQueue } from "./conflict-queue";
import { createFakePeopleApi } from "./fake-people-api";
import { GoogleSync, GoogleSyncUnavailable } from "./google-sync";
import type { ContactFiles } from "./people-import";

function setup(available = true) {
  const api = createFakePeopleApi([
    {
      resourceName: "people/1",
      etag: "e1",
      metadata: { sources: [{ type: "CONTACT", id: "1", etag: "s1" }] },
      names: [{ givenName: "Ada", familyName: "Tester" }],
      emailAddresses: [{ type: "work", value: "ada@x.org" }],
    },
  ]);
  const store = new Map<string, string>();
  const files: ContactFiles = {
    list: () => [...store].map(([path, source]) => ({ path, source })),
    create: async (path, source) => {
      store.set(path, source);
      return path;
    },
    write: async (path, source) => void store.set(path, source),
  };
  let link: GoogleLink | undefined;
  const disconnect = vi.fn(async () => {});
  const fetchSpy = vi.fn((_id: string, url: string, init?: RequestInit) =>
    api.transport(url, init),
  );
  const oauth = {
    connect: async () => ({
      id: "conn-1",
      account: { id: "sub-1", email: "me@example.org" },
    }),
    fetch: fetchSpy,
    disconnect,
    list: async () => [],
  } as unknown as PluginOAuth;
  const state = () => link?.state ?? { snapshots: {} };
  const queue = new GoogleConflictQueue(files, { get: state, set: () => {} });
  const sync = new GoogleSync({
    oauth: () => (available ? oauth : undefined),
    files,
    folder: () => "Contacts",
    link: () => link,
    saveLink: async (next) => void (link = next),
    queue,
    sleep: async () => {},
  });
  return { sync, store, disconnect, fetchSpy, getLink: () => link };
}

describe("GoogleSync", () => {
  it("links through the host, imports with the connection id and keeps no token", async () => {
    const t = setup();
    const link = await t.sync.connect();
    expect(link).toMatchObject({
      connectionId: "conn-1",
      account: "me@example.org",
    });
    const summary = await t.sync.sync();
    expect(summary.created).toBe(1);
    expect(t.fetchSpy.mock.calls[0]?.[0]).toBe("conn-1");
    expect(t.store.size).toBe(1);
    expect(JSON.stringify(t.getLink())).not.toMatch(/token":"(?!sync)/);
    expect((await t.sync.sync()).created).toBe(0);
    expect(t.store.size).toBe(1);
  });

  it("sends local edits only for accounts linked with edit permission", async () => {
    const t = setup();
    await t.sync.connect({ write: true });
    expect(t.getLink()?.write).toBe(true);
    await t.sync.sync();
    const path = [...t.store.keys()][0]!;
    t.store.set(path, t.store.get(path)!.replace("ada@x.org", "ada@y.org"));
    const summary = await t.sync.sync();
    expect(summary.pushed).toBe(1);
    const readOnly = setup();
    await readOnly.sync.connect();
    await readOnly.sync.sync();
    const p = [...readOnly.store.keys()][0]!;
    readOnly.store.set(
      p,
      readOnly.store.get(p)!.replace("ada@x.org", "ada@y.org"),
    );
    expect((await readOnly.sync.sync()).pushed).toBe(0);
  });

  it("shares one in-flight import", async () => {
    const t = setup();
    await t.sync.connect();
    const [a, b] = [t.sync.sync(), t.sync.sync()];
    expect(a).toBe(b);
    await a;
  });

  it("unlinks in the host and forgets state", async () => {
    const t = setup();
    await t.sync.connect();
    await t.sync.disconnect();
    expect(t.disconnect).toHaveBeenCalledWith("conn-1");
    expect(t.getLink()).toBeUndefined();
  });

  it("reports unavailable hosts and unlinked syncs", async () => {
    const none = setup(false);
    expect(none.sync.available).toBe(false);
    await expect(none.sync.connect()).rejects.toBeInstanceOf(
      GoogleSyncUnavailable,
    );
    const unlinked = setup();
    await expect(unlinked.sync.sync()).rejects.toThrow("Link a Google account");
  });
});
