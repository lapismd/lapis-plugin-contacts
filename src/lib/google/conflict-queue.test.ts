import { describe, expect, it, vi } from "vitest";
import { readContact } from "../../contacts/model";
import { createFakePeopleApi } from "./fake-people-api";
import type { GooglePerson } from "./google-person";
import { GoogleConflictQueue } from "./conflict-queue";
import {
  importContacts,
  type ContactFiles,
  type ImportState,
} from "./people-import";

const account = "me@example.org";
const ann = (phone: string): GooglePerson => ({
  resourceName: "people/1",
  etag: "e",
  metadata: { sources: [{ type: "CONTACT", id: "1", etag: "s" }] },
  names: [{ givenName: "Ann", familyName: "Tester" }],
  emailAddresses: [{ type: "work", value: "a@x.org" }],
  phoneNumbers: [{ type: "mobile", value: phone }],
});

function setup() {
  const store = new Map<string, string>();
  const files: ContactFiles = {
    list: () => [...store].map(([path, source]) => ({ path, source })),
    create: async (path, source) => (store.set(path, source), path),
    write: async (path, source, expected) => {
      if (store.get(path) !== expected) throw Error("changed");
      store.set(path, source);
    },
  };
  let state: ImportState = { snapshots: {} };
  const queue = new GoogleConflictQueue(files, {
    get: () => state,
    set: (next) => (state = next),
  });
  const api = createFakePeopleApi([ann("+44 100")], 10);
  const run = async () => {
    const result = await importContacts({
      transport: api.transport,
      account,
      folder: "/contacts",
      files,
      state,
      sleep: async () => {},
    });
    state = result.state;
    queue.record(result.outcomes, account);
    return result;
  };
  return { store, queue, api, run, state: () => state };
}

describe("Google conflict queue", () => {
  it("queues a conflict, then writes the reviewed text and advances the snapshot", async () => {
    const { store, queue, api, run, state } = setup();
    const listener = vi.fn();
    queue.subscribe(listener);
    await run();
    const path = "/contacts/ann-tester.md";
    store.set(path, store.get(path)!.replace("+44 100", "+44 200"));
    api.upsert(ann("+44 300"));
    await run();
    expect(queue.entries.map((e) => e.path)).toEqual([path]);
    const [entry] = queue.entries;
    expect(entry.left).toContain("+44 200");
    expect(entry.right).toContain("+44 300");
    expect(entry.base).toContain("+44 100");
    expect(state().snapshots[path]).toContain("+44 100");

    await queue.resolve(path, entry.right);
    expect(readContact(path, store.get(path)!).phones[0].value).toBe("+44 300");
    expect(queue.entries).toEqual([]);
    expect(state().snapshots[path]).toContain("+44 300");
    expect(listener).toHaveBeenLastCalledWith([]);

    api.upsert(ann("+44 300"));
    const again = await run();
    expect(again.outcomes.map((o) => o.kind)).toEqual(["unchanged"]);
  });

  it("replaces a repeated conflict, drops it when it clears and refuses a changed file", async () => {
    const { store, queue, api, run } = setup();
    await run();
    const path = "/contacts/ann-tester.md";
    store.set(path, store.get(path)!.replace("+44 100", "+44 200"));
    api.upsert(ann("+44 300"));
    await run();
    api.upsert(ann("+44 400"));
    await run();
    expect(queue.entries).toHaveLength(1);
    expect(queue.entries[0].right).toContain("+44 400");

    const entry = queue.entries[0];
    const original = store.get(path)!;
    store.set(path, original + "\nEdited meanwhile.");
    // The file the reviewer saw changed; the write must not clobber it.
    const files = (queue as unknown as { files: ContactFiles }).files;
    const write = vi
      .spyOn(files, "write")
      .mockRejectedValueOnce(Error("changed"));
    await expect(queue.resolve(path, entry.right)).rejects.toThrow("changed");
    write.mockRestore();
    expect(queue.entries).toHaveLength(1);

    queue.dismiss(path);
    expect(queue.entries).toEqual([]);
    await expect(queue.resolve(path, "")).rejects.toThrow("no conflict");
  });
});
