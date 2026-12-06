/**
 * Directory filtering, sorting and group chip colours. Filters use Design
 * Core's FilterBuilder state (as the canvas table does); matching stays here
 * because the builder never evaluates host records.
 */
import type {
  FilterField,
  FilterNode,
  FilterValue,
  StructuredFilterState,
} from "@lapismd/design-core/shadcn/filter-builder";
import { primary } from "./person";
import { pending, timeline, type Contact } from "./model";

/** Theme tones TagList offers; danger is left out so a group never reads as an error. */
const groupTones = ["accent", "success", "warning", "neutral"] as const;
export type GroupTone = (typeof groupTones)[number];

/** A stable tone per group name, so a group keeps its colour everywhere. */
export function groupTone(group: string): GroupTone {
  let hash = 5381;
  for (const char of group.trim().toLowerCase())
    hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0;
  return groupTones[Math.abs(hash) % groupTones.length];
}

/**
 * Tones for a known set of groups. Each group starts at its stable hashed
 * tone and moves to the next free one when another group already holds it, so
 * up to four groups never share a colour. Groups are placed in name order, so
 * the result does not depend on which contact is read first.
 */
export function groupToneMap(
  groups: readonly string[],
): Map<string, GroupTone> {
  const names = [...new Set(groups.map((group) => group.trim()))].sort((a, b) =>
    a.toLowerCase().localeCompare(b.toLowerCase()),
  );
  const taken = new Set<GroupTone>();
  const tones = new Map<string, GroupTone>();
  for (const name of names) {
    let index = groupTones.indexOf(groupTone(name));
    for (
      let step = 0;
      step < groupTones.length && taken.has(groupTones[index]);
      step++
    )
      index = (index + 1) % groupTones.length;
    const tone = groupTones[index];
    taken.add(tone);
    tones.set(name, tone);
  }
  return tones;
}

const includes = [
  { id: "includes", label: "includes", value: "single" },
  { id: "excludes", label: "does not include", value: "single" },
  { id: "empty", label: "has none", value: "none" },
  { id: "not-empty", label: "has any", value: "none" },
] as const;

export function contactFilterFields(groups: string[]): FilterField[] {
  return [
    { id: "name", label: "Name", type: "text" },
    { id: "organisation", label: "Organisation", type: "text" },
    {
      id: "group",
      label: "Group",
      type: "enum",
      options: groups.map((group) => ({ value: group, label: group })),
      operators: [...includes],
    },
    { id: "favourite", label: "Favourite", type: "boolean" },
    { id: "overdue", label: "Overdue follow-up", type: "boolean" },
    { id: "pending", label: "Pending replies", type: "number" },
    { id: "lastContact", label: "Last contacted", type: "date" },
    { id: "nextDue", label: "Next due", type: "date" },
  ];
}

type FieldValue = string | number | boolean | string[] | undefined;

function fieldValue(
  contact: Contact,
  field: string,
  today: string,
): FieldValue {
  const open = pending(contact);
  switch (field) {
    case "name":
      return contact.name;
    case "organisation":
      return primary(contact.organizations)?.name || undefined;
    case "group":
      return contact.groups;
    case "favourite":
      return !!contact.favourite;
    case "overdue":
      return open.some((item) => item.due < today);
    case "pending":
      return open.length;
    case "lastContact":
      return timeline(contact)[0]?.date;
    case "nextDue":
      return open[0]?.due;
  }
  return undefined;
}

const isEmpty = (value: FieldValue) =>
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);
const text = (value: FilterValue | FieldValue) =>
  String(value ?? "").toLowerCase();
const list = (value: FilterValue) => (Array.isArray(value) ? value : [value]);

function compare(actual: FieldValue, operator: string, wanted: FilterValue) {
  if (operator === "empty") return isEmpty(actual);
  if (operator === "not-empty") return !isEmpty(actual);
  if (Array.isArray(actual)) {
    // Groups: a contact matches a group it belongs to.
    const has = actual.some((item) => text(item) === text(wanted));
    if (operator === "includes" || operator === "eq") return has;
    if (operator === "excludes" || operator === "neq") return !has;
    return false;
  }
  if (typeof actual === "boolean") {
    const want = wanted === true || wanted === "true";
    return operator === "neq" ? actual !== want : actual === want;
  }
  if (isEmpty(actual)) return operator === "neq" || operator.startsWith("not-");
  if (typeof actual === "number") {
    const n = Number(wanted);
    return (
      (
        {
          eq: actual === n,
          neq: actual !== n,
          lt: actual < n,
          lte: actual <= n,
          gt: actual > n,
          gte: actual >= n,
        } as Record<string, boolean>
      )[operator] ?? false
    );
  }
  const a = text(actual);
  const w = text(wanted);
  switch (operator) {
    case "eq":
      return a === w;
    case "neq":
      return a !== w;
    // Dates are ISO days, so text order is calendar order.
    case "lt":
      return a < w;
    case "lte":
      return a <= w;
    case "gt":
      return a > w;
    case "gte":
      return a >= w;
    case "contains":
      return a.includes(w);
    case "not-contains":
      return !a.includes(w);
    case "starts-with":
      return a.startsWith(w);
    case "not-starts-with":
      return !a.startsWith(w);
    case "ends-with":
      return a.endsWith(w);
    case "not-ends-with":
      return !a.endsWith(w);
    case "contains-any":
      return list(wanted).some((item) => a.includes(text(item)));
    case "contains-all":
      return list(wanted).every((item) => a.includes(text(item)));
    case "not-contains-any":
      return !list(wanted).some((item) => a.includes(text(item)));
    case "not-contains-all":
      return !list(wanted).every((item) => a.includes(text(item)));
  }
  return false;
}

function matchesNode(
  contact: Contact,
  node: FilterNode,
  today: string,
): boolean {
  if (node.kind === "condition")
    return compare(
      fieldValue(contact, node.field, today),
      node.operator,
      node.value,
    );
  if (!node.children.length) return true;
  const results = node.children.map((child) =>
    matchesNode(contact, child, today),
  );
  if (node.match === "any") return results.some(Boolean);
  if (node.match === "none") return !results.some(Boolean);
  return results.every(Boolean);
}

export function matchesFilter(
  contact: Contact,
  state: StructuredFilterState,
  today: string,
) {
  return matchesNode(contact, state.root, today);
}

export const sortOptions = [
  { value: "name", label: "Name" },
  { value: "lastContact", label: "Last contacted" },
  { value: "nextDue", label: "Next due" },
  { value: "pending", label: "Pending replies" },
] as const;
export type SortKey = (typeof sortOptions)[number]["value"];
export type SortDirection = "asc" | "desc";

/** The natural first direction: A–Z, most recent contact, soonest due, most pending. */
export const defaultDirection: Record<SortKey, SortDirection> = {
  name: "asc",
  lastContact: "desc",
  nextDue: "asc",
  pending: "desc",
};

/** Sorted copy; contacts missing the value go last either way, then by name. */
export function sortContacts(
  contacts: Contact[],
  key: SortKey,
  direction: SortDirection,
  today: string,
) {
  const sign = direction === "asc" ? 1 : -1;
  return [...contacts].sort((a, b) => {
    const x = fieldValue(a, key, today);
    const y = fieldValue(b, key, today);
    const missing = Number(isEmpty(x)) - Number(isEmpty(y));
    if (missing) return missing;
    const order =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x ?? "").localeCompare(String(y ?? ""));
    return order * sign || a.name.localeCompare(b.name);
  });
}
