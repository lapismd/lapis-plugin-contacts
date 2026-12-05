import { describe, it, expect } from "vitest";
import {
  MemoryContacts,
  addDays,
  blankProfile,
  daysBetween,
  dueLabel,
  lastContact,
  matches,
  pending,
  readContact,
  timeline,
  writeContact,
} from "./model";
function setup() {
  const store = new MemoryContacts({}, "2026-12-05");
  store.save({
    ...blankProfile(),
    name: "Anne",
    notes: "# Notes\n\nKeep this line.\n",
  });
  return { store, current: () => store.list()[0] };
}
describe("Markdown contacts", () => {
  it("reads legacy contact details and migrates only an edited list", () => {
    const path = "contacts/anne.md";
    const source =
      "---\nname: Anne\nemail: old@example.org\nphone: '+44 1234'\n# retained\ncustom: yes\n---\nNotes";
    const store = new MemoryContacts({ [path]: source }, "2026-12-05");
    const contact = store.list()[0];
    expect(contact.emails).toEqual([{ label: "", value: "old@example.org" }]);
    const emails = [
      ...contact.emails,
      { label: "Work", value: "team@example.org" },
    ];
    const urls = [{ label: "Portfolio", value: "https://example.org/work" }];
    store.save({ ...contact, emails, urls }, contact);
    expect(store.list()[0]).toMatchObject({
      emails,
      urls,
      phones: [{ label: "", value: "+44 1234" }],
    });
    expect(store.source(path)).not.toMatch(/^email:/m);
    expect(store.source(path)).toContain("phone: '+44 1234'");
    expect(store.source(path)).toContain("# retained");
    expect(matches(store.list()[0], "all", "team@example.org")).toBe(true);
    const edited = store.list()[0];
    store.save({ ...edited, phones: [], emails: [], urls: [] }, edited);
    expect(store.source(path)).not.toMatch(/^(phones?|emails?|urls):/m);
  });
  it("rejects an invalid method list or website without replacing the original", () => {
    const { store, current } = setup();
    const path = current().path,
      original = store.source(path);
    for (const field of [
      "phones: nope",
      "emails: [{label: Work}]",
      "urls: [{value: 'javascript:alert(1)'}]",
    ]) {
      expect(() =>
        store.replaceSource(
          path,
          "---\nname: Anne\n" + field + "\n---\n",
          original,
        ),
      ).toThrow();
      expect(store.source(path)).toBe(original);
    }
  });
  it("round trips the note body and keeps unknown frontmatter when edited", () => {
    const { store, current } = setup();
    const c = current();
    const source = writeContact({ ...c, ...{ handle: "@anne" } });
    store.files.set(c.path, source);
    store.save({ ...current(), name: "Anne Li" }, current());
    expect(current()).toMatchObject({
      name: "Anne Li",
      path: "contacts/anne.md",
      handle: "@anne",
      notes: c.notes,
    });
    expect(readContact(c.path, source.replaceAll("\n", "\r\n")).name).toBe(
      "Anne",
    );
  });
  it("scopes by folder and prevents overwrites for duplicate names", () => {
    const { store, current } = setup();
    store.save(current());
    expect(store.list()).toHaveLength(2);
    store.configure("/people/", 3);
    expect(store.list()).toHaveLength(0);
    expect(() => store.configure("../people", 3)).toThrow();
    expect(store.folder).toBe("people");
    store.configure("contacts", 0);
    expect(store.list()).toHaveLength(2);
  });
  it("uses calendar days for deadlines including leap days and DST", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(dueLabel("2026-12-02", "2026-12-05")).toBe("3 days overdue");
    expect(dueLabel("2026-12-05", "2026-12-05")).toBe("Due today");
  });
  it("tracks individual topics in both directions and snapshots the interval", () => {
    const { store, current } = setup();
    store.open(current(), "Book", "mine");
    store.configure("contacts", 1);
    store.open(current(), "Call", "theirs", "2026-12-04");
    store.open(current(), "Visit", "mine");
    expect(pending(current()).map((x) => x.due)).toEqual([
      "2026-12-04",
      "2026-12-06",
      "2026-12-12",
    ]);
    store.resolve(current(), pending(current())[0].id);
    expect(pending(current())).toHaveLength(2);
    expect(matches(current(), "theirs", "")).toBe(false);
    expect(matches(current(), "mine", "ANN")).toBe(true);
    expect(lastContact(current(), store.today)).toBe("No contact logged");
  });
  it("uses latest actual interaction, even when a past call is recorded later", () => {
    const { store, current } = setup();
    const log = (date: string) =>
      store.log(current(), { date, channel: "Call", note: "Catch up" });
    log("2026-12-04");
    log("2026-11-20");
    expect(timeline(current())[0].date).toBe("2026-12-04");
    expect(lastContact(current(), store.today)).toBe("Yesterday");
    expect(() => log("2026-12-06")).toThrow();
  });
});

it("keeps raw edits verbatim and rejects invalid or stale changes atomically", () => {
  const { store, current } = setup();
  const path = current().path,
    old = store.source(path);
  const raw =
    "---\n# Keep me\nname: Anne\ncustom: 'literal value'\n---\n**Note**\n";
  store.replaceSource(path, raw, old);
  expect(store.source(path)).toBe(raw);
  expect(() =>
    store.replaceSource(path, "---\nname: Anne\ngroups: broken\n---\n", raw),
  ).toThrow(/groups/);
  expect(() => store.replaceSource(path, old, old)).toThrow(/changed/);
  expect(store.source(path)).toBe(raw);
  store.save({ ...current(), favourite: true }, current());
  expect(store.source(path)).toContain("# Keep me");
  expect(store.source(path)).toContain("custom: 'literal value'");
  expect(current().notes).toBe("**Note**\n");
});
