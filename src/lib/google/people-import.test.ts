import { describe, expect, it, vi } from "vitest";
import { readContact } from "../../contacts/model";
import { createFakePeopleApi } from "./fake-people-api";
import type { GooglePerson } from "./google-person";
import { PeopleApiError, listConnections } from "./people-client";
import { importContacts, type ContactFiles } from "./people-import";

const account = "me@example.org";
const person = (id: string, email: string, given: string): GooglePerson => ({
  resourceName: "people/" + id,
  etag: "e-" + id,
  metadata: { sources: [{ type: "CONTACT", id, etag: "s-" + id }] },
  names: [{ givenName: given, familyName: "Tester" }],
  emailAddresses: [{ type: "work", value: email }],
  phoneNumbers: [
    { type: "mobile", value: "+44 1632 960" + id.padStart(3, "0") },
  ],
});

function vault(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  const files: ContactFiles = {
    list: () => [...store].map(([path, source]) => ({ path, source })),
    create: async (path, source) => {
      let used = path;
      for (let n = 2; store.has(used); n++)
        used = path.replace(/\.md$/, "-" + n + ".md");
      store.set(used, source);
      return used;
    },
    write: async (path, source, expected) => {
      if (store.get(path) !== expected) throw Error("changed");
      store.set(path, source);
    },
  };
  return { files, store };
}
const noSleep = async () => {};

describe("People client", () => {
  it("follows pages and returns the sync token", async () => {
    const api = createFakePeopleApi(
      [
        person("1", "a@x.org", "A"),
        person("2", "b@x.org", "B"),
        person("3", "c@x.org", "C"),
      ],
      2,
    );
    const result = await listConnections(api.transport);
    expect(result.people).toHaveLength(3);
    expect(result.nextSyncToken).toBe("sync-1");
    expect(result.fullResync).toBe(true);
    expect(api.requests).toHaveLength(2);
    expect(api.requests[0]).toContain("requestSyncToken=true");
    expect(api.requests[0]).toContain("personFields=");
    expect(api.requests[1]).toContain("pageToken=page-2");
  });

  it("retries 429 and 5xx with back-off and honours retry-after", async () => {
    const api = createFakePeopleApi([person("1", "a@x.org", "A")]);
    api.failNext(429, "", { "retry-after": "2" });
    api.failNext(503);
    const sleep = vi.fn(async () => {});
    const result = await listConnections(api.transport, { sleep });
    expect(result.people).toHaveLength(1);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([2000, 1000]);
  });

  it("gives up after the retries and reports Google's error", async () => {
    const api = createFakePeopleApi();
    for (let n = 0; n < 5; n++) api.failNext(500);
    await expect(
      listConnections(api.transport, { sleep: noSleep, retries: 2 }),
    ).rejects.toBeInstanceOf(PeopleApiError);
    api.failNext(
      403,
      JSON.stringify({
        error: { status: "PERMISSION_DENIED", message: "No scope." },
      }),
    );
    await expect(
      listConnections(api.transport, { sleep: noSleep }),
    ).rejects.toMatchObject({
      status: 403,
      code: "PERMISSION_DENIED",
      message: "No scope.",
    });
  });

  it("returns only changes for a sync token and falls back to a full import when it expires", async () => {
    const api = createFakePeopleApi(
      [person("1", "a@x.org", "A"), person("2", "b@x.org", "B")],
      10,
    );
    const first = await listConnections(api.transport);
    api.upsert(person("3", "c@x.org", "C"));
    const next = await listConnections(api.transport, {
      syncToken: first.nextSyncToken,
    });
    expect(next.people.map((p) => p.resourceName)).toEqual(["people/3"]);
    expect(next.fullResync).toBe(false);
    api.expireToken(next.nextSyncToken!);
    const resync = await listConnections(api.transport, {
      syncToken: next.nextSyncToken,
    });
    expect(resync.fullResync).toBe(true);
    expect(resync.people).toHaveLength(3);
  });
});

describe("Google import", () => {
  it("creates, then merges, links and leaves contacts alone on repeat", async () => {
    const api = createFakePeopleApi(
      [person("1", "a@x.org", "Ann"), person("2", "b@x.org", "Bob")],
      10,
    );
    const { files, store } = vault();
    const first = await importContacts({
      transport: api.transport,
      account,
      folder: "/contacts",
      files,
      state: { snapshots: {} },
      sleep: noSleep,
    });
    expect(first.outcomes.map((o) => o.kind)).toEqual(["created", "created"]);
    expect([...store.keys()].sort()).toEqual([
      "/contacts/ann-tester.md",
      "/contacts/bob-tester.md",
    ]);
    const ann = readContact(
      "/contacts/ann-tester.md",
      store.get("/contacts/ann-tester.md")!,
    );
    expect(ann.emails[0].value).toBe("a@x.org");
    expect(store.get("/contacts/ann-tester.md")).toContain(
      "resourceName: people/1",
    );

    // A local interaction and a remote phone change: both survive.
    store.set(
      "/contacts/ann-tester.md",
      store
        .get("/contacts/ann-tester.md")!
        .replace("interactions: []\n", "")
        .replace("followUps: []\n", "")
        .replace(
          /^---\n/,
          '---\ninteractions:\n  - { date: "2026-12-05", channel: Call, note: Hello }\n',
        ),
    );
    api.upsert({
      ...person("1", "a@x.org", "Ann"),
      phoneNumbers: [{ type: "mobile", value: "+44 9999" }],
    });
    const second = await importContacts({
      transport: api.transport,
      account,
      folder: "/contacts",
      files,
      state: first.state,
      sleep: noSleep,
    });
    expect(second.fullResync).toBe(false);
    expect(second.outcomes.map((o) => o.kind)).toEqual(["merged"]);
    const merged = readContact(
      "/contacts/ann-tester.md",
      store.get("/contacts/ann-tester.md")!,
    );
    expect(merged.phones[0].value).toBe("+44 9999");
    expect(merged.interactions).toHaveLength(1);

    api.upsert({
      ...person("1", "a@x.org", "Ann"),
      phoneNumbers: [{ type: "mobile", value: "+44 9999" }],
    });
    const third = await importContacts({
      transport: api.transport,
      account,
      folder: "/contacts",
      files,
      state: second.state,
      sleep: noSleep,
    });
    expect(third.outcomes.map((o) => o.kind)).toEqual(["unchanged"]);
  });

  it("reports conflicts without writing, and ambiguous and deleted people", async () => {
    const api = createFakePeopleApi([person("1", "a@x.org", "Ann")], 10);
    const { files, store } = vault();
    const first = await importContacts({
      transport: api.transport,
      account,
      folder: "/contacts",
      files,
      state: { snapshots: {} },
      sleep: noSleep,
    });
    const path = "/contacts/ann-tester.md";
    store.set(path, store.get(path)!.replace("+44 1632 960001", "+44 111"));
    api.upsert({
      ...person("1", "a@x.org", "Ann"),
      phoneNumbers: [{ type: "mobile", value: "+44 222" }],
    });
    const before = store.get(path);
    const second = await importContacts({
      transport: api.transport,
      account,
      folder: "/contacts",
      files,
      state: first.state,
      sleep: noSleep,
    });
    expect(second.outcomes[0]).toMatchObject({ kind: "conflict", path });
    expect(store.get(path)).toBe(before);
    expect(second.state.snapshots[path]).toBe(first.state.snapshots[path]);

    // A stranger who shares an email is never linked silently.
    store.set(
      "/contacts/other.md",
      "---\nresourceName: contacts/other\nname: Other\nemailAddresses:\n  - { value: shared@x.org }\n---\n",
    );
    api.upsert(person("9", "shared@x.org", "Sam"));
    api.remove("people/1");
    const third = await importContacts({
      transport: api.transport,
      account,
      folder: "/contacts",
      files,
      state: second.state,
      sleep: noSleep,
    });
    expect(third.outcomes.map((o) => o.kind).sort()).toEqual([
      "ambiguous",
      "deleted",
    ]);
    expect(store.has("/contacts/sam-tester.md")).toBe(false);
  });
});
