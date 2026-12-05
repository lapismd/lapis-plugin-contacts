import { MemoryVaultAdapter, Vault } from "@lapis-notes/api";
import { describe, expect, it } from "vitest";
import { blankProfile } from "../contacts/model";
import { VaultContacts } from "./vault-contacts";

const ADA =
  "---\nresourceName: contacts/ada-1\nname: Ada Lovelace\norganizations:\n  - name: Analytical Engines\n    title: Mathematician\n# kept\ncustom: yes\n---\nOriginal notes.\n";
const OUTSIDE = "---\nname: Not a contact here\n---\nOutside.\n";

async function vault(files: Record<string, string>) {
  const id = "contacts-" + crypto.randomUUID();
  const adapter = new MemoryVaultAdapter(files, { name: "Test", vaultId: id });
  const open = async () => {
    const vault = new Vault(adapter);
    await vault.load();
    return { vault };
  };
  return { adapter, open };
}
const store = async (
  app: { vault: Vault },
  today = "2026-12-05",
  problems: string[] = [],
) => {
  const contacts = new VaultContacts(
    app.vault,
    () => today,
    ({ path }) => problems.push(path),
  );
  contacts.configure("/contacts", 7);
  const stop = await contacts.start();
  return { contacts, stop };
};
const read = (app: { vault: Vault }, path: string) =>
  app.vault.read(app.vault.getFileByPath(path)!);

describe("vault-backed contacts", () => {
  it("lists only the configured folder and persists an edit across reopening", async () => {
    const { open } = await vault({
      "contacts/ada.md": ADA,
      "elsewhere/outside.md": OUTSIDE,
    });
    const first = await open();
    const { contacts, stop } = await store(first);
    const [ada] = contacts.list();
    expect(contacts.list().map((c) => c.name)).toEqual(["Ada Lovelace"]);
    await contacts.save(
      {
        ...ada,
        organizations: [{ ...ada.organizations[0], title: "Programmer" }],
      },
      ada,
    );
    stop();

    const second = await open();
    const reopened = await store(second);
    expect(reopened.contacts.list()[0].organizations[0].title).toBe(
      "Programmer",
    );
    const text = await read(second, "contacts/ada.md");
    expect(text).toContain("# kept");
    expect(text).toContain("Original notes.");
    expect(await read(second, "elsewhere/outside.md")).toBe(OUTSIDE);
  });

  it("creates distinct files for repeated names and keeps an edited path", async () => {
    const { open } = await vault({});
    const app = await open();
    const { contacts } = await store(app);
    await contacts.save({ ...blankProfile(), name: "Sam Rowe" });
    await contacts.save({ ...blankProfile(), name: "Sam Rowe" });
    expect(
      contacts
        .list()
        .map((c) => c.path)
        .sort(),
    ).toEqual(["contacts/sam-rowe-2.md", "contacts/sam-rowe.md"]);
    const first = contacts
      .list()
      .find((c) => c.path === "contacts/sam-rowe.md")!;
    const path = await contacts.save({ ...first, favourite: true }, first);
    expect(path).toBe(first.path);
    expect(await read(app, path)).toContain("favourite: true");
  });

  it("reports a malformed file and keeps the rest available", async () => {
    const { open } = await vault({
      "contacts/ada.md": ADA,
      "contacts/broken.md": "no frontmatter",
    });
    const problems: string[] = [];
    const { contacts } = await store(await open(), "2026-12-05", problems);
    expect(contacts.list().map((c) => c.name)).toEqual(["Ada Lovelace"]);
    expect(problems).toEqual(["contacts/broken.md"]);
    expect(contacts.problems.map((p) => p.path)).toEqual([
      "contacts/broken.md",
    ]);
  });

  it("follows external edits, renames and deletions", async () => {
    const { open } = await vault({ "contacts/ada.md": ADA });
    const app = await open();
    const { contacts } = await store(app);
    let notified = 0;
    contacts.subscribe(() => notified++);
    const file = app.vault.getFileByPath("contacts/ada.md")!;
    await app.vault.modify(file, ADA.replace("Mathematician", "Analyst"));
    await contacts.reload();
    expect(contacts.list()[0].organizations[0].title).toBe("Analyst");
    await app.vault.rename(file, "contacts/lovelace.md");
    await contacts.reload();
    expect(contacts.list()[0].path).toBe("contacts/lovelace.md");
    await app.vault.delete(app.vault.getFileByPath("contacts/lovelace.md")!);
    await contacts.reload();
    expect(contacts.list()).toEqual([]);
    expect(notified).toBeGreaterThan(0);
  });

  it("refuses a conflicting external edit and leaves the disk content alone", async () => {
    const { open } = await vault({ "contacts/ada.md": ADA });
    const app = await open();
    const { contacts } = await store(app);
    const [ada] = contacts.list();
    const file = app.vault.getFileByPath("contacts/ada.md")!;
    const external = ADA.replace("Mathematician", "Analyst");
    await app.vault.modify(file, external);
    await contacts.reload();
    await expect(
      contacts.save(
        {
          ...ada,
          organizations: [{ ...ada.organizations[0], title: "Programmer" }],
        },
        ada,
      ),
    ).rejects.toThrow(/changed while you were editing/);
    expect(await read(app, "contacts/ada.md")).toBe(external);
    // Independent fields still merge with the external edit.
    await contacts.save({ ...ada, favourite: true }, ada);
    const merged = await read(app, "contacts/ada.md");
    expect(merged).toContain("Analyst");
    expect(merged).toContain("favourite: true");
  });

  it("persists favourites, interactions and both reply directions", async () => {
    const { open } = await vault({ "contacts/ada.md": ADA });
    const app = await open();
    const { contacts } = await store(app);
    let ada = contacts.list()[0];
    await contacts.save({ ...ada, favourite: true }, ada);
    ada = contacts.list()[0];
    await contacts.log(ada, {
      date: "2026-12-01",
      channel: "Call",
      note: "Hi",
    });
    ada = contacts.list()[0];
    await contacts.open(ada, "Send draft", "mine");
    ada = contacts.list()[0];
    await contacts.open(ada, "Await review", "theirs", "2026-12-20");
    ada = contacts.list()[0];
    await contacts.resolve(ada, ada.followUps[0].id);
    const reopened = (await store(await open())).contacts.list();
    expect(reopened).toHaveLength(0 + 1);
    const text = await read(app, "contacts/ada.md");
    const other = (await store(app)).contacts.list()[0];
    expect(other.favourite).toBe(true);
    expect(other.interactions).toHaveLength(1);
    expect(other.followUps.map((f) => [f.direction, !!f.resolved])).toEqual([
      ["mine", true],
      ["theirs", false],
    ]);
    expect(other.followUps[0].due).toBe("2026-12-12");
    expect(text).toContain("# kept");
  });

  it("adopts a missing permanent identity with a compare-and-write", async () => {
    const { open } = await vault({
      "contacts/ada.md": ADA.replace("resourceName: contacts/ada-1\n", ""),
    });
    const app = await open();
    const { contacts } = await store(app);
    const id = contacts.list()[0].resourceName;
    await contacts.reload();
    expect(await read(app, "contacts/ada.md")).toContain(id);
  });

  it("evaluates deadlines against a clock that can advance", async () => {
    const { open } = await vault({ "contacts/ada.md": ADA });
    let day = "2026-12-05";
    const app = await open();
    const contacts = new VaultContacts(app.vault, () => day);
    contacts.configure("/contacts", 7);
    await contacts.start();
    expect(contacts.today).toBe("2026-12-05");
    day = "2026-12-06";
    expect(contacts.today).toBe("2026-12-06");
  });
});
