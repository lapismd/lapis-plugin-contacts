import { parse } from "yaml";

import { describe, it, expect } from "vitest";
import { birthdayDraftLabel, formatBirthday } from "./person";
import {
  dropTargetId,
  parseDropTarget,
  resolveSelection,
  selectionMode,
} from "./contact-selection";
import {
  MemoryContacts,
  addDays,
  blankProfile,
  completed,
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
  it("edits an open follow-up in place and rejects a blank topic", () => {
    const { store, current } = setup();
    store.open(current(), "Book", "mine", "2026-12-10");
    const { id, opened } = pending(current())[0];
    store.edit(current(), id, {
      topic: "  Book venue ",
      direction: "theirs",
      due: "2026-12-08",
    });
    expect(pending(current())).toEqual([
      {
        id,
        opened,
        topic: "Book venue",
        direction: "theirs",
        due: "2026-12-08",
      },
    ]);
    expect(() => store.edit(current(), id, { topic: " " })).toThrow(
      "Enter a topic.",
    );
    expect(pending(current())[0].topic).toBe("Book venue");
  });
  it("reopens a resolved follow-up and deletes follow-ups outright", () => {
    const { store, current } = setup();
    store.open(current(), "Book", "mine", "2026-12-10");
    store.open(current(), "Call", "theirs", "2026-12-08");
    const [call, book] = pending(current());
    store.resolve(current(), call.id);
    expect(completed(current())).toEqual([{ ...call, resolved: store.today }]);
    store.reopen(current(), call.id);
    expect(completed(current())).toEqual([]);
    expect(pending(current())).toEqual([call, book]);
    store.resolve(current(), book.id);
    store.remove(current(), book.id);
    store.remove(current(), call.id);
    expect(current().followUps).toEqual([]);
  });
  it("files contacts into favourites or a group, skipping ones already there", () => {
    const { store, current } = setup();
    const contact = current();
    expect(store.file([contact], { kind: "group", group: "Book club" })).toBe(
      1,
    );
    expect(current().groups).toContain("Book club");
    expect(store.file([current()], { kind: "group", group: "Book club" })).toBe(
      0,
    );
    expect(store.file([current()], { kind: "favourites" })).toBe(
      contact.favourite ? 0 : 1,
    );
    expect(current().favourite).toBe(true);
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
    "---\nresourceName: " +
    current().resourceName +
    "\n# Keep me\nname: Anne\ncustom: 'literal value'\n---\n**Note**\n";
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

it("round trips extended contact fields and preserves empty and legacy documents", () => {
  const { store, current } = setup();
  const before = current();
  expect(before).toMatchObject({
    customFields: [],
    addresses: [],
    significantDates: [],
    relatedPeople: [],
    tags: [],
  });
  const extra = {
    tags: ["people/design"],
    customFields: [{ label: "Signal", value: "anne.12" }],
    addresses: [
      {
        type: "Studio",
        streetAddress: "12 Grove Road",
        start: "2024-07-01",
        end: "2026-07-01",
      },
    ],
    significantDates: [{ label: "Met", date: "2020-02-29" }],
    relatedPeople: ["contacts/maya.md"],
  };
  store.save({ ...before, ...extra }, before);
  expect(readContact(before.path, store.source(before.path))).toMatchObject(
    extra,
  );
  const saved = store.source(before.path);
  expect(() =>
    store.save(
      {
        ...current(),
        addresses: [{ ...extra.addresses[0], end: "2020-01-01" }],
      },
      current(),
    ),
  ).toThrow(/end/i);
  expect(() =>
    store.save({ ...current(), relatedPeople: [before.path] }, current()),
  ).toThrow(/self|same contact/i);
  expect(() =>
    store.replaceSource(
      before.path,
      saved.replace("2020-02-29", "2021-02-29"),
      saved,
    ),
  ).toThrow(/date/i);
  expect(store.source(before.path)).toBe(saved);
  store.save(
    {
      ...current(),
      tags: [],
      addresses: [],
      significantDates: [],
      relatedPeople: [],
      customFields: [],
    },
    current(),
  );
  expect(store.source(before.path)).not.toMatch(
    /^(tags|addresses|significantDates|relatedPeople|userDefined):/m,
  );
});

it("validates fixtures, authored frontmatter and Markdown editor values against the shipped schema", async () => {
  const { Ajv } = await import("ajv");
  const { default: addFormats } = await import("ajv-formats");
  const { parse } = await import("yaml");
  const { default: schema } = await import("../../schemas/contact.schema.json");
  const ajv = new Ajv({ strictTypes: false });
  addFormats(ajv);
  ajv.addSchema(schema, "contact");
  const valid = ajv.getSchema("contact")!;
  const form = ajv.getSchema("contact#/definitions/form")!;
  const fixtures = import.meta.glob("../preview/vault/contacts/*.md", {
    eager: true,
    query: "?raw",
    import: "default",
  });
  for (const source of Object.values(fixtures)) {
    expect(
      valid(parse((source as string).split("---")[1])),
      JSON.stringify(valid.errors),
    ).toBe(true);
  }
  const { store, current } = setup();
  const profile = {
    ...current(),
    tags: ["people/team"],
    relatedPeople: ["contacts/maya.md"],
    addresses: [{ streetAddress: "20 Grove Road", start: "2024-02-29" }],
    significantDates: [{ label: "Met", date: "2024-02-29" }],
    customFields: [{ label: "Handle", value: "anne.20" }],
  };
  store.save(profile, current());
  expect(form(profile)).toBe(true);
  expect(valid(parse(store.source(profile.path).split("---")[1]))).toBe(true);
  expect(form({ ...profile, notes: 42 })).toBe(false);
  expect(
    valid({
      ...profile,
      significantDates: [{ label: "Met", date: "2023-02-29" }],
    }),
  ).toBe(false);
  expect(
    valid({ ...profile, customFields: [{ value: "Missing label" }] }),
  ).toBe(false);
});

it("edits a Google Person without losing primary names, source identifiers or unedited entries", () => {
  const source =
    "---\nresourceName: people/c123\netag: old-etag\nnames:\n  - givenName: Aya\n    familyName: Tan\n    metadata: { primary: true }\nemailAddresses:\n  - { type: work, value: aya@example.org, metadata: {source: {id: 123}} }\norganizations: [{name: Studio, title: Architect, department: Design}]\ninteractions: [{date: '2026-12-01', channel: Call, note: Hello}]\ntags: [studio]\nbirthdays: [{date: {month: 2, day: 29}}]\n---\nHello";
  const path = "contacts/aya.md";
  const store = new MemoryContacts({ [path]: source }, "2026-12-05");
  const person = store.list()[0];
  expect(person.name).toBe("Aya Tan");
  expect(person.emails[0]).toMatchObject({
    label: "work",
    value: "aya@example.org",
  });
  store.save(
    {
      ...person,
      emails: [{ ...person.emails[0], value: "aya.new@example.org" }],
    },
    person,
  );
  const written = parse(store.source(path).split("---")[1]);
  expect(written.emailAddresses[0]).toEqual({
    type: "work",
    value: "aya.new@example.org",
    metadata: { source: { id: 123 } },
  });
  expect(written).toMatchObject({
    resourceName: "people/c123",
    etag: "old-etag",
    tags: ["studio"],
    interactions: [{ date: "2026-12-01", channel: "Call", note: "Hello" }],
    birthdays: [{ date: { month: 2, day: 29 } }],
  });
  expect(written).not.toHaveProperty("emails");
});

it("persists one identity through edits, filename changes, Google linking and reopening", () => {
  const store = new MemoryContacts(
    {
      "contacts/old.md":
        "---\r\n# Keep this comment\r\nname: Anne\r\n---\r\nBody",
    },
    "2026-12-05",
  );
  const original = store.list()[0];
  expect(original.resourceName).toMatch(/^contacts\/[0-9a-f-]{36}$/);
  const copy = store.save({ ...blankProfile(), name: original.name });
  expect(
    store.list().find((item) => item.path === copy)?.resourceName,
  ).not.toBe(original.resourceName);
  store.save({ ...original, name: "Anne Li" }, original);
  const source = store.source(original.path);
  const linked = source.replace(
    "---\r\n",
    "---\r\ngoogle: {resourceName: people/c123}\r\n",
  );
  store.replaceSource(original.path, linked, source);
  const reopened = new MemoryContacts(
    { "contacts/new-file.md": linked },
    store.today,
  );
  expect(reopened.list()[0]).toMatchObject({
    name: "Anne Li",
    resourceName: original.resourceName,
    google: { resourceName: "people/c123" },
  });
  expect(linked).toContain("# Keep this comment\r\n");
  expect(() =>
    store.replaceSource(
      original.path,
      linked.replace(original.resourceName, "people/c123"),
      linked,
    ),
  ).toThrow(/permanent/);
  expect(store.source(original.path)).toBe(linked);
  store.replaceSource(original.path, "---\nname: Anne\n---\nNew notes", linked);
  expect(
    store.list().find((item) => item.path === original.path)?.resourceName,
  ).toBe(original.resourceName);
});

it("preserves independently refreshed Google fields and Lapis history, and rejects a competing field edit", () => {
  const { store, current } = setup();
  const draft = current();
  store.log(draft, { date: store.today, channel: "Call", note: "Local call" });
  const source = store.source(draft.path);
  const refreshed = source.replace(
    "---\n",
    "---\ngoogle: {resourceName: people/c123}\netag: refreshed\norganizations: [{name: Design studio}]\n",
  );
  store.replaceSource(draft.path, refreshed, source);
  store.save({ ...draft, tags: ["design"] }, draft);
  expect(current()).toMatchObject({
    tags: ["design"],
    interactions: [{ note: "Local call" }],
    organizations: [{ name: "Design studio" }],
    etag: "refreshed",
  });
  const before = store.source(draft.path);
  expect(() =>
    store.save(
      { ...draft, organizations: [{ name: "Different studio" }] },
      draft,
    ),
  ).toThrow(/organizations changed/);
  expect(store.source(draft.path)).toBe(before);
});

it("titles a birthday draft with its formatted date", () => {
  const draft = (year: string, month: string, day: string, text = "") => ({
    year,
    month,
    day,
    text,
  });
  expect(birthdayDraftLabel(draft("1988", "6", "14"))).toBe(
    formatBirthday({ date: { year: 1988, month: 6, day: 14 } }),
  );
  expect(birthdayDraftLabel(draft("", "2", "29"))).toBe(
    formatBirthday({ date: { month: 2, day: 29 } }),
  );
  // Out-of-range parts are ignored until they are fixed.
  expect(birthdayDraftLabel(draft("", "13", "2", "Spring"))).toBe("Spring");
  expect(birthdayDraftLabel(draft("", "", ""))).toBe("");
});

it("selects contacts like task rows: replace, toggle and range", () => {
  const visible = ["a", "b", "c", "d"];
  expect(resolveSelection(visible, ["a"], "a", "c", "replace")).toEqual({
    ids: ["c"],
    anchor: "c",
  });
  expect(resolveSelection(visible, ["a"], "a", "c", "toggle")).toEqual({
    ids: ["a", "c"],
    anchor: "a",
  });
  expect(resolveSelection(visible, ["a", "c"], "a", "a", "toggle")).toEqual({
    ids: ["c"],
    anchor: "c",
  });
  expect(resolveSelection(visible, ["d"], "d", "b", "range")).toEqual({
    ids: ["b", "c", "d"],
    anchor: "d",
  });
  // Hidden ids fall out of the selection.
  expect(resolveSelection(["a", "b"], ["a", "x"], "x", "b", "toggle")).toEqual({
    ids: ["a", "b"],
    anchor: "a",
  });
  expect(selectionMode({ shiftKey: true, metaKey: true, ctrlKey: false })).toBe(
    "range",
  );
  expect(
    selectionMode({ shiftKey: false, metaKey: false, ctrlKey: true }),
  ).toBe("toggle");
  expect(
    parseDropTarget(dropTargetId({ kind: "group", group: "Book club" })),
  ).toEqual({ kind: "group", group: "Book club" });
  expect(parseDropTarget("favourites")).toEqual({ kind: "favourites" });
  expect(parseDropTarget("group/")).toBeNull();
});
