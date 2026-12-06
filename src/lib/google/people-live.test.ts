// Opt-in acceptance lane against the real People API. It is skipped unless
// LAPIS_GOOGLE_ACCESS_TOKEN holds an access token for a disposable test account
// (scope contacts.readonly; contacts for the write test, which also needs
// LAPIS_GOOGLE_ALLOW_WRITE=1). The write test creates and deletes its own contact.
import { describe, expect, it } from "vitest";
import { readContact } from "../../contacts/model";
import type { GooglePerson } from "./google-person";
import { PEOPLE_ORIGIN, type PeopleTransport } from "./people-client";
import { importContacts, type ContactFiles } from "./people-import";
import { pushContacts } from "./people-push";

const token = process.env.LAPIS_GOOGLE_ACCESS_TOKEN;
const allowWrite = process.env.LAPIS_GOOGLE_ALLOW_WRITE === "1";
const account = "live-test-account";

const transport: PeopleTransport = async (url, init) => {
  const response = await fetch(url, {
    method: init?.method ?? "GET",
    headers: { authorization: "Bearer " + token, ...init?.headers },
    body: init?.body,
  });
  return {
    status: response.status,
    headers: Object.fromEntries(response.headers),
    body: await response.text(),
  };
};

function vault() {
  const store = new Map<string, string>();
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
  return { store, files };
}

const call = async (path: string, method: string, body?: unknown) => {
  const response = await fetch(PEOPLE_ORIGIN + path, {
    method,
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw Error(response.status + " " + text);
  return JSON.parse(text || "{}") as GooglePerson;
};

describe.skipIf(!token)("real People API", () => {
  it("imports every connection and a second import changes nothing", async () => {
    const { store, files } = vault();
    const first = await importContacts({
      transport,
      account,
      folder: "contacts",
      files,
      state: { snapshots: {} },
    });
    expect(first.state.syncToken).toBeTruthy();
    for (const [path, source] of store) readContact(path, source);
    const second = await importContacts({
      transport,
      account,
      folder: "contacts",
      files,
      state: first.state,
    });
    expect(second.fullResync).toBe(false);
    expect(
      second.outcomes.filter(
        (o) => o.kind === "conflict" || o.kind === "created",
      ),
    ).toEqual([]);
  }, 120_000);

  it.skipIf(!allowWrite)(
    "sends an edit to a contact it created and refuses a stale etag",
    async () => {
      const marker = "Lapis acceptance " + Date.now();
      const created = await call(
        "/v1/people:createContact?personFields=names,emailAddresses,metadata",
        "POST",
        {
          names: [{ givenName: marker }],
          emailAddresses: [{ value: "acceptance@example.org" }],
        },
      );
      try {
        const { store, files } = vault();
        const imported = await importContacts({
          transport,
          account,
          folder: "contacts",
          files,
          state: { snapshots: {} },
        });
        const path = [...store].find(([, s]) => s.includes(marker))?.[0];
        expect(path).toBeTruthy();
        store.set(
          path!,
          store
            .get(path!)!
            .replace("acceptance@example.org", "changed@example.org"),
        );
        const pushed = await pushContacts({
          transport,
          account,
          files,
          state: imported.state,
        });
        expect(pushed.outcomes).toEqual([
          { kind: "pushed", path, fields: ["emailAddresses"] },
        ]);
        const stale = await pushContacts({
          transport,
          account,
          files: {
            ...files,
            list: () =>
              files.list().map((f) => ({
                ...f,
                source: f.source
                  .replace(/changed@example\.org/, "again@example.org")
                  .replace(/^etag: .*$/m, "etag: stale"),
              })),
          },
          state: pushed.state,
        });
        expect(stale.outcomes).toEqual([{ kind: "stale", path }]);
      } finally {
        await call("/v1/" + created.resourceName + ":deleteContact", "DELETE");
      }
    },
    120_000,
  );
});
