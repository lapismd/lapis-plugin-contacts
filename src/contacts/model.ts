import { parse, parseDocument, stringify } from "yaml";
import {
  methodInfo,
  methodKinds,
  readMethods,
  type ContactMethods,
} from "./contact-methods";

export type Direction = "mine" | "theirs";
export type Interaction = { date: string; channel: string; note: string };
export type FollowUp = {
  id: string;
  topic: string;
  direction: Direction;
  opened: string;
  due: string;
  resolved?: string;
};
export type Profile = ContactMethods & {
  name: string;
  role: string;
  organisation: string;
  groups: string[];
  favourite: boolean;
  notes: string;
};
export type Contact = Profile & {
  path: string;
  interactions: Interaction[];
  followUps: FollowUp[];
};
export const blankProfile = (): Profile => ({
  name: "",
  role: "",
  organisation: "",
  emails: [],
  phones: [],
  urls: [],
  groups: [],
  favourite: false,
  notes: "",
});

const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
export function readContact(path: string, source: string): Contact {
  const parts = frontmatter.exec(source);
  if (!parts) throw Error("Missing frontmatter in " + path);
  const fields = parse(parts[1]);
  if (typeof fields?.name !== "string" || !fields.name.trim())
    throw Error("Missing name in " + path);
  for (const key of ["role", "organisation"]) {
    if (key in fields && typeof fields[key] !== "string")
      throw Error(key + " must be text.");
  }
  if ("favourite" in fields && typeof fields.favourite !== "boolean")
    throw Error("favourite must be true or false.");
  if (
    "groups" in fields &&
    (!Array.isArray(fields.groups) ||
      !fields.groups.every(
        (group: unknown) => typeof group === "string" && group.trim(),
      ) ||
      new Set(fields.groups).size !== fields.groups.length)
  )
    throw Error("groups must be a list of unique names.");
  for (const key of ["interactions", "followUps"])
    if (key in fields && !Array.isArray(fields[key]))
      throw Error(key + " must be a list.");
  for (const item of fields.interactions ?? []) {
    if (
      !item ||
      typeof item.channel !== "string" ||
      typeof item.note !== "string"
    )
      throw Error("Each interaction needs a channel and note.");
    epoch(item.date);
  }
  const ids = new Set<string>();
  for (const item of fields.followUps ?? []) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !item.id ||
      ids.has(item.id) ||
      typeof item.topic !== "string" ||
      !item.topic.trim() ||
      !["mine", "theirs"].includes(item.direction)
    )
      throw Error("Each follow-up needs a unique ID, topic and direction.");
    ids.add(item.id);
    epoch(item.opened);
    epoch(item.due);
    if (item.resolved !== undefined) epoch(item.resolved);
  }
  const { email, phone, ...metadata } = fields;
  return {
    ...blankProfile(),
    interactions: [],
    followUps: [],
    ...metadata,
    emails: readMethods("emails", fields.emails, email),
    phones: readMethods("phones", fields.phones, phone),
    urls: readMethods("urls", fields.urls),
    path,
    notes: source.slice(parts[0].length),
  };
}
export function writeContact({
  path: _path,
  notes,
  ...frontmatter
}: Contact): string {
  const fields: Record<string, unknown> = { ...frontmatter };
  for (const kind of methodKinds) {
    if (!frontmatter[kind].length) delete fields[kind];
  }
  return "---\n" + stringify(fields, { lineWidth: 0 }) + "---\n" + notes;
}
const MS_PER_DAY = 86400000;
function epoch(value: string) {
  const date = new Date(value + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(+date) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw Error("Choose a valid date.");
  return date.getTime();
}
export function addDays(date: string, days: number) {
  return new Date(epoch(date) + days * MS_PER_DAY).toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string) {
  return (epoch(to) - epoch(from)) / MS_PER_DAY;
}
export function dueLabel(due: string, today: string) {
  const days = daysBetween(due, today);
  if (days === 0) return "Due today";
  const unit = Math.abs(days) === 1 ? "day" : "days";
  return days > 0 ? `${days} ${unit} overdue` : `Due in ${-days} ${unit}`;
}
export const timeline = (contact: Contact) =>
  [...contact.interactions]
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
export const pending = (contact: Contact) =>
  contact.followUps
    .filter((item) => !item.resolved)
    .sort((a, b) => a.due.localeCompare(b.due));
export const directionLabel = (direction: Direction) =>
  direction === "mine" ? "I owe a reply" : "Waiting on them";
export function lastContact(contact: Contact, today: string) {
  const last = timeline(contact)[0];
  if (!last) return "No contact logged";
  const days = daysBetween(last.date, today);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : days + " days ago";
}
export function folderPath(input: string) {
  const folder = input.trim().replace(/^\/+|\/+$/g, "");
  if (
    !folder ||
    folder
      .split("/")
      .some((part) => !part.trim() || part === "." || part === "..") ||
    /[\\\x00-\x1f]/.test(folder)
  )
    throw Error("Choose a folder inside the vault.");
  return folder;
}
export function matches(contact: Contact, filter: string, search: string) {
  const match =
    filter === "all" ||
    (filter === "favourites" && contact.favourite) ||
    (filter.startsWith("group/") && contact.groups.includes(filter.slice(6))) ||
    pending(contact).some((item) => item.direction === filter);
  const text = [
    contact.name,
    contact.role,
    contact.organisation,
    ...methodKinds.flatMap((kind) =>
      contact[kind].flatMap((entry) => [entry.label, entry.value]),
    ),
    ...contact.groups,
  ]
    .join(" ")
    .toLocaleLowerCase();
  return match && text.includes(search.trim().toLocaleLowerCase());
}

export class MemoryContacts {
  readonly files: Map<string, string>;
  folder = "contacts";
  interval = 7;
  constructor(
    seed: Record<string, string>,
    readonly today: string,
  ) {
    this.files = new Map(Object.entries(seed));
  }
  list() {
    return [...this.files]
      .filter(
        ([path]) =>
          path.slice(0, path.lastIndexOf("/")) === this.folder &&
          path.endsWith(".md"),
      )
      .map(([path, source]) => readContact(path, source))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  configure(folder: string, interval: number) {
    if (!Number.isSafeInteger(interval) || interval < 0 || interval > 3650)
      throw Error("Choose a reply interval from 0 to 3650 days.");
    this.folder = folderPath(folder);
    this.interval = interval;
  }
  save(profile: Profile, existing?: Contact) {
    const name = profile.name.trim();
    if (!name) throw Error("Enter a name.");
    const stem =
      name
        .normalize("NFKD")
        .replace(/\p{Mark}/gu, "")
        .toLowerCase()
        .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
        .replace(/^-|-$/g, "") || "contact";
    let path = existing?.path ?? this.folder + "/" + stem + ".md";
    for (let i = 2; !existing && this.files.has(path); i++)
      path = this.folder + "/" + stem + "-" + i + ".md";
    this.put({
      interactions: [],
      followUps: [],
      ...existing,
      ...profile,
      emails: readMethods("emails", profile.emails),
      phones: readMethods("phones", profile.phones),
      urls: readMethods("urls", profile.urls),
      name,
      path,
    });
    return path;
  }
  source(path: string) {
    const source = this.files.get(path);
    if (source === undefined) throw Error("This contact no longer exists.");
    return source;
  }
  replaceSource(path: string, source: string, expected: string) {
    if (this.source(path) !== expected)
      throw Error(
        "This contact changed while you were editing. Copy your draft and reopen the file.",
      );
    readContact(path, source);
    this.files.set(path, source);
  }
  private put(contact: Contact) {
    const existing = this.files.get(contact.path);
    if (existing === undefined) {
      this.files.set(contact.path, writeContact(contact));
      return;
    }
    const previous = readContact(contact.path, existing);
    const header = frontmatter.exec(existing)!;
    const document = parseDocument(header[1]);
    // Update owned fields in the existing YAML document so unrelated keys,
    // comments and scalar styles survive a form edit.
    for (const key of [
      "name",
      "organisation",
      "role",
      "groups",
      "favourite",
      "interactions",
      "followUps",
    ] as const) {
      if (JSON.stringify(previous[key]) !== JSON.stringify(contact[key]))
        document.set(key, contact[key]);
    }
    for (const kind of methodKinds) {
      if (JSON.stringify(previous[kind]) === JSON.stringify(contact[kind]))
        continue;
      const legacy = methodInfo[kind].legacy;
      if (legacy) document.delete(legacy);
      if (contact[kind].length) document.set(kind, contact[kind]);
      else document.delete(kind);
    }
    const newline = header[0].startsWith("---\r\n") ? "\r\n" : "\n";
    this.files.set(
      contact.path,
      [
        "---",
        document.toString({ lineWidth: 0 }).trimEnd().replaceAll("\n", newline),
        "---",
        contact.notes,
      ].join(newline),
    );
  }
  log(contact: Contact, interaction: Interaction) {
    if (epoch(interaction.date) > epoch(this.today))
      throw Error("Choose today or an earlier date.");
    this.put({
      ...contact,
      interactions: [...contact.interactions, interaction],
    });
  }
  open(
    contact: Contact,
    topic: string,
    direction: Direction,
    due = addDays(this.today, this.interval),
  ) {
    if (!topic.trim()) throw Error("Enter a topic.");
    epoch(due);
    this.put({
      ...contact,
      followUps: [
        ...contact.followUps,
        {
          id: crypto.randomUUID(),
          topic: topic.trim(),
          direction,
          due,
          opened: this.today,
        },
      ],
    });
  }
  resolve(contact: Contact, id: string) {
    this.put({
      ...contact,
      followUps: contact.followUps.map((item) =>
        item.id === id && !item.resolved
          ? { ...item, resolved: this.today }
          : item,
      ),
    });
  }
}

export type ContactsStore = Pick<
  MemoryContacts,
  | "today"
  | "folder"
  | "interval"
  | "list"
  | "configure"
  | "save"
  | "source"
  | "replaceSource"
  | "log"
  | "open"
  | "resolve"
>;
