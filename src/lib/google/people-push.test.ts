import { describe, expect, it } from "vitest";
import { createFakePeopleApi } from "./fake-people-api";
import { googleLinkOf, type GooglePerson } from "./google-person";
import { importContacts, type ContactFiles } from "./people-import";
import { pushContacts } from "./people-push";

const account = "me@example.org";
const ada: GooglePerson = {
  resourceName: "people/1",
  etag: "e1",
  metadata: { sources: [{ type: "CONTACT", id: "1", etag: "s1" }] },
  names: [{ givenName: "Ada", familyName: "Tester" }],
  emailAddresses: [{ type: "work", value: "ada@x.org" }],
  phoneNumbers: [{ type: "mobile", value: "+44 1632 960001" }],
};

async function linked() {
  const api = createFakePeopleApi([ada]);
  const store = new Map<string, string>();
  const files: ContactFiles = {
    list: () => [...store].map(([path, source]) => ({ path, source })),
    create: async (path, source) => (store.set(path, source), path),
    write: async (path, source, expected) => {
      if (store.get(path) !== expected) throw Error("changed");
      store.set(path, source);
    },
  };
  const imported = await importContacts({
    transport: api.transport,
    account,
    folder: "contacts",
    files,
    state: { snapshots: {} },
  });
  const path = [...store.keys()][0]!;
  return { api, store, files, state: imported.state, path };
}

describe("People push", () => {
  it("sends only the edited fields and adopts Google's new etag", async () => {
    const t = await linked();
    t.store.set(
      t.path,
      t.store.get(t.path)!.replace("+44 1632 960001", "+44 1632 960999"),
    );
    const result = await pushContacts({
      transport: t.api.transport,
      account,
      files: t.files,
      state: t.state,
    });
    expect(result.outcomes).toEqual([
      { kind: "pushed", path: t.path, fields: ["phoneNumbers"] },
    ]);
    const patch = t.api.requests.find((url) => url.includes(":updateContact"))!;
    expect(patch).toContain("updatePersonFields=phoneNumbers");
    expect(googleLinkOf(t.path, t.store.get(t.path)!)?.etag).not.toBe("e1");
    const again = await pushContacts({
      transport: t.api.transport,
      account,
      files: t.files,
      state: result.state,
    });
    expect(again.outcomes).toEqual([]);
    const next = await importContacts({
      transport: t.api.transport,
      account,
      folder: "contacts",
      files: t.files,
      state: result.state,
    });
    expect(next.outcomes.every((o) => o.kind === "unchanged")).toBe(true);
  });

  it("does not overwrite a contact Google changed first", async () => {
    const t = await linked();
    t.store.set(
      t.path,
      t.store.get(t.path)!.replace("+44 1632 960001", "+44 1632 960999"),
    );
    t.api.upsert({
      ...ada,
      etag: "e2",
      phoneNumbers: [{ type: "work", value: "+44 20 0" }],
    });
    const result = await pushContacts({
      transport: t.api.transport,
      account,
      files: t.files,
      state: t.state,
    });
    expect(result.outcomes).toEqual([{ kind: "stale", path: t.path }]);
    expect(t.store.get(t.path)).toContain("960999");
    expect(result.state.snapshots[t.path]).toBe(t.state.snapshots[t.path]);
  });

  it("leaves unchanged and skipped contacts alone", async () => {
    const t = await linked();
    const quiet = await pushContacts({
      transport: t.api.transport,
      account,
      files: t.files,
      state: t.state,
    });
    expect(quiet.outcomes).toEqual([]);
    t.store.set(t.path, t.store.get(t.path)!.replace("960001", "960777"));
    const skipped = await pushContacts({
      transport: t.api.transport,
      account,
      files: t.files,
      state: t.state,
      skip: new Set([t.path]),
    });
    expect(skipped.outcomes).toEqual([]);
  });
});
