import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { readContact } from "../../contacts/model";
import type { GooglePerson } from "./google-person";
import { matchContact, reconcile, resolveConflict } from "./reconcile";

const path = "contacts/clara-huang.md";
const clara = readFileSync(
  new URL("../../preview/vault/contacts/clara-huang.md", import.meta.url),
  "utf8",
);
const account = "clara@example.org";

function person(change: (fields: Record<string, any>) => void = () => {}) {
  const fields = parse(/^---\n([\s\S]*?)\n---/.exec(clara)![1]);
  const result = {
    resourceName: fields.resourceName,
    etag: fields.etag,
    metadata: fields.metadata,
    names: fields.names,
    organizations: fields.organizations,
    birthdays: fields.birthdays,
    emailAddresses: fields.emailAddresses,
    phoneNumbers: fields.phoneNumbers,
    addresses: fields.addresses,
    userDefined: fields.userDefined,
  } as Record<string, any>;
  change(result);
  return result as GooglePerson;
}

function merged(result: ReturnType<typeof reconcile>) {
  if (result.kind !== "merged")
    throw Error("Expected merged, got " + result.kind);
  return result;
}

describe("Google reconciliation", () => {
  it("links an existing contact and keeps every Lapis-owned field", () => {
    const first = merged(
      reconcile({ path, local: clara, person: person(), account }),
    );
    const contact = readContact(path, first.source);
    expect(contact.resourceName).toBe("people/c102938");
    expect(first.source).toContain("account: clara@example.org");
    expect(contact.interactions).toHaveLength(1);
    expect(contact.followUps).toHaveLength(1);
    expect(contact.groups).toEqual(["Work"]);
    expect(contact.notes).toContain("Interested in accessible tools");
    const again = reconcile({
      path,
      local: first.source,
      base: first.snapshot,
      person: person(),
      account,
    });
    expect(again.kind).toBe("unchanged");
  });

  it("imports a remote phone change beside a local interaction, twice", () => {
    const linked = merged(
      reconcile({ path, local: clara, person: person(), account }),
    );
    const local = linked.source.replace(
      "interactions:\n",
      'interactions:\n  - date: "2026-12-05"\n    channel: Call\n    note: Talked through the roadmap.\n',
    );
    const remote = person((fields) => {
      fields.phoneNumbers = [{ type: "work", value: "+44 1632 960099" }];
      fields.etag = "next-etag";
      fields.metadata = {
        sources: [{ type: "CONTACT", id: "c102938", etag: "next-source-etag" }],
      };
    });
    const result = merged(
      reconcile({
        path,
        local,
        base: linked.snapshot,
        person: remote,
        account,
      }),
    );
    const contact = readContact(path, result.source);
    expect(contact.phones.map((phone) => phone.value)).toEqual([
      "+44 1632 960099",
    ]);
    expect(contact.interactions).toHaveLength(2);
    expect(contact.resourceName).toBe("people/c102938");
    expect(result.source).toContain("next-source-etag");
    const twice = reconcile({
      path,
      local: result.source,
      base: result.snapshot,
      person: remote,
      account,
    });
    expect(twice.kind).toBe("unchanged");
  });

  it("raises a conflict when both sides edit the same phone, and resolves it", () => {
    const linked = merged(
      reconcile({ path, local: clara, person: person(), account }),
    );
    const local = linked.source.replace("+44 1632 960012", "+44 1632 960111");
    const remote = person((fields) => {
      fields.phoneNumbers = [{ type: "mobile", value: "+44 1632 960222" }];
    });
    const input = {
      path,
      local,
      base: linked.snapshot,
      person: remote,
      account,
    };
    const result = reconcile(input);
    if (result.kind !== "conflict") throw Error("Expected a conflict.");
    expect(result.left).toContain("960111");
    expect(result.right).toContain("960222");
    expect(result.base).toContain("960012");
    const saved = resolveConflict(input, result.left);
    expect(readContact(path, saved).phones[0].value).toBe("+44 1632 960111");
    expect(readContact(path, saved).interactions).toHaveLength(1);
  });

  it("treats fields outside the read mask as not read", () => {
    const linked = merged(
      reconcile({ path, local: clara, person: person(), account }),
    );
    const partial = person((fields) => {
      delete fields.phoneNumbers;
      fields.names = [{ givenName: "Clara", familyName: "Huang-Lee" }];
    });
    const result = merged(
      reconcile({
        path,
        local: linked.source,
        base: linked.snapshot,
        person: partial,
        account,
        readMask: ["names"],
      }),
    );
    const contact = readContact(path, result.source);
    expect(contact.phones).toHaveLength(1);
    expect(contact.names[0].familyName).toBe("Huang-Lee");
  });

  it("keeps address date ranges when a remote address changes", () => {
    const dated = clara.replace(
      "country: UK }",
      'country: UK, start: "2024-01-01", end: "2025-12-31" }',
    );
    const linked = merged(
      reconcile({ path, local: dated, person: person(), account }),
    );
    expect(readContact(path, linked.source).addresses[0]).toMatchObject({
      start: "2024-01-01",
      end: "2025-12-31",
    });
    const moved = person((fields) => {
      fields.addresses = [
        {
          type: "work",
          streetAddress: "99 New Road",
          city: "Bristol",
          country: "UK",
        },
      ];
    });
    const result = merged(
      reconcile({
        path,
        local: linked.source,
        base: linked.snapshot,
        person: moved,
        account,
      }),
    );
    expect(readContact(path, result.source).addresses[0]).toMatchObject({
      streetAddress: "99 New Road",
      start: "2024-01-01",
      end: "2025-12-31",
    });
  });

  it("reports remote deletion without changing the contact", () => {
    const gone = person((fields) => {
      fields.metadata = { deleted: true };
    });
    expect(reconcile({ path, local: clara, person: gone, account })).toEqual({
      kind: "deleted",
    });
  });

  it("matches by account-scoped link, and never links shared emails silently", () => {
    const linked = merged(
      reconcile({ path, local: clara, person: person(), account }),
    );
    const files = [{ path, source: linked.source }];
    expect(matchContact(files, person(), account)).toEqual({
      kind: "linked",
      path,
    });
    expect(matchContact(files, person(), "someone@else.example").kind).toBe(
      "ambiguous",
    );
    const stranger = person((fields) => {
      fields.resourceName = "people/c999";
      fields.emailAddresses = [{ value: "nobody@example.net" }];
    });
    expect(matchContact(files, stranger, account)).toEqual({ kind: "none" });
  });
});
