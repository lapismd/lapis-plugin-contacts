import { describe, expect, it } from "vitest";
import { readContact } from "../../contacts/model";
import { displayPhoto } from "../../contacts/person";
import { createFakePeopleApi } from "./fake-people-api";
import type { GooglePerson } from "./google-person";
import { importContacts, type ContactFiles } from "./people-import";

const member = (name: string) => ({
  contactGroupMembership: { contactGroupResourceName: name },
});
const ada: GooglePerson = {
  resourceName: "people/1",
  etag: "e1",
  names: [{ givenName: "Ada", familyName: "Tester" }],
  emailAddresses: [{ value: "ada@x.org" }],
  photos: [
    { url: "https://lh3.googleusercontent.com/ada" },
    { url: "https://lh3.googleusercontent.com/silhouette", default: true },
  ],
  memberships: [
    member("contactGroups/family"),
    member("contactGroups/myContacts"),
  ],
};

function vault() {
  const store = new Map<string, string>();
  const files: ContactFiles = {
    list: () => [...store].map(([path, source]) => ({ path, source })),
    create: async (path, source) => (store.set(path, source), path),
    write: async (path, source, expected) => {
      if (store.get(path) !== expected) throw Error("changed");
      store.set(path, source);
    },
  };
  return { store, files };
}

describe("Google groups and photos on import", () => {
  it("adds the user's Google groups without removing Lapis groups", async () => {
    const api = createFakePeopleApi([ada]);
    api.groups.push(
      {
        resourceName: "contactGroups/family",
        name: "Family",
        groupType: "USER_CONTACT_GROUP",
      },
      {
        resourceName: "contactGroups/myContacts",
        name: "myContacts",
        groupType: "SYSTEM_CONTACT_GROUP",
      },
    );
    const { store, files } = vault();
    const first = await importContacts({
      transport: api.transport,
      account: "me@x.org",
      folder: "contacts",
      files,
      state: { snapshots: {} },
    });
    const path = [...store.keys()][0]!;
    expect(readContact(path, store.get(path)!).groups).toEqual(["Family"]);
    expect(displayPhoto(readContact(path, store.get(path)!).photos)).toBe(
      "https://lh3.googleusercontent.com/ada",
    );
    store.set(
      path,
      store
        .get(path)!
        .replace(/groups:[\s\S]*?(?=\n\w)/, "groups:\n  - Work\n  - Family"),
    );
    api.upsert({
      ...ada,
      etag: "e2",
      memberships: [member("contactGroups/family")],
    });
    await importContacts({
      transport: api.transport,
      account: "me@x.org",
      folder: "contacts",
      files,
      state: first.state,
    });
    expect(readContact(path, store.get(path)!).groups).toEqual([
      "Work",
      "Family",
    ]);
  });
});
