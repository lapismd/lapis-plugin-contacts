import { parse, stringify } from "yaml";
import { readContact, writeContact } from "../../contacts/model";

/** The slice of a Google People `Person` that Contacts imports. */
export interface GooglePerson {
  resourceName: string;
  etag?: string;
  metadata?: {
    deleted?: boolean;
    sources?: { type?: string; id?: string; etag?: string }[];
  };
  names?: unknown[];
  organizations?: unknown[];
  birthdays?: unknown[];
  photos?: unknown[];
  emailAddresses?: unknown[];
  phoneNumbers?: unknown[];
  urls?: unknown[];
  userDefined?: unknown[];
  addresses?: unknown[];
  memberships?: {
    contactGroupMembership?: { contactGroupResourceName?: string };
  }[];
}

/**
 * Frontmatter keys that Google owns. Everything else (interactions, follow-ups,
 * tags, groups, favourite, notes, related people) is Lapis-owned and is never
 * part of a merge, so it cannot conflict or be overwritten.
 */
export const GOOGLE_KEYS = [
  "names",
  "organizations",
  "birthdays",
  "photos",
  "emailAddresses",
  "phoneNumbers",
  "urls",
  "userDefined",
  "addresses",
] as const;
export type GoogleKey = (typeof GOOGLE_KEYS)[number];

type Fields = Record<string, unknown>;
type Row = Record<string, unknown>;

const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** Read, validate and rewrite a contact so equal content has equal text. */
export function canonicalContact(path: string, source: string) {
  return writeContact(readContact(path, source));
}

function fieldsOf(source: string): Fields {
  const parts = frontmatter.exec(source);
  if (!parts) throw Error("Missing frontmatter.");
  return parse(parts[1]) as Fields;
}

/** The Google link a contact file carries, if any. */
export function googleLinkOf(path: string, source: string) {
  const fields = fieldsOf(canonicalContact(path, source));
  const google = fields.google as
    { resourceName?: string; account?: string } | undefined;
  if (!google?.resourceName || !google.account) return undefined;
  return {
    resourceName: google.resourceName,
    account: google.account,
    etag: typeof fields.etag === "string" ? fields.etag : undefined,
  };
}

function withFields(source: string, fields: Fields) {
  const parts = frontmatter.exec(source);
  if (!parts) throw Error("Missing frontmatter.");
  return (
    "---\n" +
    stringify(fields, { lineWidth: 0 }) +
    "---\n" +
    source.slice(parts[0].length)
  );
}

// Address date ranges belong to Lapis, not to the Google address.
const withoutDates = (row: Row) => {
  const { start, end, ...rest } = row;
  return rest;
};

function present(value: unknown): value is unknown[] {
  return Array.isArray(value) && value.length > 0;
}

/** The Google-owned fields of a contact file, as stable YAML text. */
export function localProjection(path: string, source: string) {
  const fields = fieldsOf(canonicalContact(path, source));
  return projectFields(
    Object.fromEntries(
      GOOGLE_KEYS.map((key) => [
        key,
        key === "addresses" && present(fields[key])
          ? (fields[key] as Row[]).map(withoutDates)
          : fields[key],
      ]),
    ),
  );
}

/**
 * The Google-owned fields of a remote Person. A key missing from the read
 * mask was not read, so it keeps the local value instead of reading as removed.
 */
export function personProjection(
  person: GooglePerson,
  localText: string,
  readMask?: readonly string[],
) {
  const own = parse(localText || "{}") as Fields | null;
  return projectFields(
    Object.fromEntries(
      GOOGLE_KEYS.map((key) => [
        key,
        readMask && !readMask.includes(key) ? own?.[key] : person[key],
      ]),
    ),
  );
}

function projectFields(fields: Fields) {
  const kept = Object.fromEntries(
    GOOGLE_KEYS.flatMap((key) =>
      present(fields[key]) ? [[key, fields[key]]] : [],
    ),
  );
  // Sorted keys: the same content must have the same text on every side.
  return Object.keys(kept).length
    ? stringify(kept, { lineWidth: 0, sortMapEntries: true })
    : "";
}

const addressKey = (row: Row) =>
  JSON.stringify([
    row.type ?? "",
    row.streetAddress ?? row.formattedValue ?? "",
    row.city ?? "",
    row.postalCode ?? "",
    row.country ?? row.countryCode ?? "",
  ]);

/** Carry local date ranges onto remote addresses, matching moved entries by type. */
function keepAddressDates(previous: Row[], next: Row[]): Row[] {
  const dated = previous.filter((row) => row.start || row.end);
  const used = new Set<Row>();
  const claim = (row: Row, test: (old: Row) => boolean) => {
    const old = dated.find((entry) => !used.has(entry) && test(entry));
    if (old) used.add(old);
    return old;
  };
  const matched = next.map((row) => ({
    row,
    old: claim(row, (old) => addressKey(old) === addressKey(row)),
  }));
  return matched.map(({ row, old }) => {
    const from =
      old ?? claim(row, (entry) => (entry.type ?? "") === (row.type ?? ""));
    return from
      ? {
          ...row,
          ...(from.start ? { start: from.start } : {}),
          ...(from.end ? { end: from.end } : {}),
        }
      : row;
  });
}

/**
 * Write projected Google fields and the link back into a contact, leaving
 * every Lapis-owned field and its address date ranges untouched.
 */
export function applyProjection(
  path: string,
  local: string,
  projection: string,
  person: GooglePerson,
  account: string,
) {
  const fields = fieldsOf(canonicalContact(path, local));
  const next = (projection.trim() ? parse(projection) : {}) as Fields;
  if (!next || typeof next !== "object" || Array.isArray(next))
    throw Error("The Google fields must be a YAML mapping.");
  for (const key of Object.keys(next))
    if (!(GOOGLE_KEYS as readonly string[]).includes(key))
      throw Error("Unknown Google field: " + key);
  const previousAddresses = (fields.addresses ?? []) as Row[];
  for (const key of GOOGLE_KEYS) {
    if (present(next[key])) fields[key] = next[key];
    else delete fields[key];
  }
  if (present(fields.addresses))
    fields.addresses = keepAddressDates(
      previousAddresses,
      fields.addresses as Row[],
    );
  fields.google = { resourceName: person.resourceName, account };
  if (person.etag) fields.etag = person.etag;
  else delete fields.etag;
  if (person.metadata) fields.metadata = person.metadata;
  else delete fields.metadata;
  return canonicalContact(path, withFields(local, fields));
}
