export interface ContactAddress {
  type?: string;
  formattedValue?: string;
  streetAddress?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  countryCode?: string;
  extendedAddress?: string;
  poBox?: string;
  start?: string;
  end?: string;
}

export function formatAddress(row: ContactAddress) {
  return (
    [
      row.poBox,
      row.streetAddress,
      row.extendedAddress,
      row.city,
      row.region,
      row.postalCode,
      row.country || row.countryCode,
    ]
      .filter(Boolean)
      .join(", ") ||
    row.formattedValue ||
    ""
  );
}

export interface SignificantDate {
  label: string;
  date: string;
}

export interface ContactFields {
  addresses: ContactAddress[];
  significantDates: SignificantDate[];
  relatedPeople: string[];
  tags: string[];
}

function list(value: unknown, key: string): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw Error(key + " must be a list.");
  return value;
}

function object(value: unknown, key: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid " + key + " entry.");
  return value as Record<string, unknown>;
}

function text(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim())
    throw Error("Enter a " + label + ".");
  return value.trim();
}

export function epoch(value: string) {
  const date = new Date(value + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(+date) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw Error("Choose a valid date.");
  }
  return date.getTime();
}

function calendarDate(value: unknown): string {
  const date = text(value, "date");
  epoch(date);
  return date;
}

// Lapis accepts a delimited frontmatter string as well as an ordered YAML list.
export function readTags(value: unknown): string[] {
  const items =
    typeof value === "string"
      ? value.split(/[,;\s]+/).filter(Boolean)
      : list(value, "tags");
  const tags = items.map((item) => text(item, "tag").replace(/^#/, ""));
  if (tags.some((tag) => !tag)) throw Error("Enter a tag name.");
  return [...new Set(tags)];
}

export function readContactFields(
  fields: Partial<Record<keyof ContactFields, unknown>>,
  path: string,
): ContactFields {
  const addresses = list(fields.addresses, "addresses").map((item) => {
    const row = object(item, "address");
    const { label, address, start, end, ...rest } = row;
    const result: ContactAddress = { ...rest };
    if (address && !result.streetAddress)
      result.streetAddress = text(address, "street address");
    if (label && !result.type) result.type = text(label, "label");
    if (!formatAddress(result).trim()) throw Error("Enter an address.");
    const from =
      start == null || start === "" ? undefined : calendarDate(start);
    const to = end == null || end === "" ? undefined : calendarDate(end);
    if (from && to && to < from)
      throw Error("The address end date must be on or after its start date.");
    return { ...result, ...(from && { start: from }), ...(to && { end: to }) };
  });
  const significantDates = list(
    fields.significantDates,
    "significantDates",
  ).map((item) => {
    const row = object(item, "significant date");
    return {
      ...row,
      label: text(row.label, "date label"),
      date: calendarDate(row.date),
    };
  });
  const relatedPeople = list(fields.relatedPeople, "relatedPeople").map(
    (item) => text(item, "contact file path"),
  );
  if (
    relatedPeople
      .filter((ref) => !/^(contacts|people)\/[^/\s]+$/.test(ref))
      .some(
        (ref) =>
          !ref.endsWith(".md") ||
          ref.includes("\\") ||
          ref.split("/").some((part) => !part || part === "." || part === ".."),
      )
  )
    throw Error("Choose a vault-relative Markdown contact path.");
  if (relatedPeople.includes(path))
    throw Error("A contact cannot be related to itself.");
  if (new Set(relatedPeople).size !== relatedPeople.length)
    throw Error("Choose each related contact once.");
  return {
    addresses,
    significantDates,
    relatedPeople,
    tags: readTags(fields.tags),
  };
}
