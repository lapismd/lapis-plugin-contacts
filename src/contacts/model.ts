import type { DropTarget } from "./contact-selection";
import { isMap, isNode, isScalar, parse, parseDocument, stringify } from "yaml";
import {
  methodInfo,
  methodKinds,
  readMethods,
  storedMethods,
  type ContactMethods,
} from "./contact-methods";

import { epoch, readContactFields, type ContactFields } from "./contact-fields";

import {
  primary,
  fullName,
  editedNames,
  validateBirthday,
  type PersonName,
  type Organization,
  type Birthday,
  type Photo,
} from "./person";
import { checkFrontmatter } from "./validate-frontmatter";

const optionalLists = [
  "tags",
  "addresses",
  "significantDates",
  "relatedPeople",
  "organizations",
  "birthdays",
  "photos",
] as const;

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
export type Profile = ContactMethods &
  ContactFields & {
    name: string;
    names: PersonName[];
    organizations: Organization[];
    birthdays: Birthday[];
    photos: Photo[];
    avatarBackground?: string;
    groups: string[];
    favourite: boolean;
    notes: string;
  };
export type Contact = Profile & {
  path: string;
  resourceName: string;
  interactions: Interaction[];
  followUps: FollowUp[];
};
export const blankProfile = (): Profile => ({
  name: "",
  names: [],
  organizations: [],
  birthdays: [],
  photos: [],
  emails: [],
  phones: [],
  urls: [],
  tags: [],
  addresses: [],
  significantDates: [],
  relatedPeople: [],
  customFields: [],
  groups: [],
  favourite: false,
  notes: "",
});

const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const newResourceName = () => "contacts/" + crypto.randomUUID();
export function readContact(
  path: string,
  source: string,
  assignId = newResourceName,
): Contact {
  const parts = frontmatter.exec(source);
  if (!parts) throw Error("Missing frontmatter in " + path);
  const fields = parse(parts[1]);
  if (!fields || typeof fields !== "object" || Array.isArray(fields))
    throw Error("Invalid contact frontmatter in " + path);
  checkFrontmatter(fields);
  const names: PersonName[] =
    fields.names ?? (fields.name ? [{ unstructuredName: fields.name }] : []);
  const organizations: Organization[] =
    fields.organizations ??
    (fields.organisation || fields.role
      ? [{ name: fields.organisation ?? "", title: fields.role ?? "" }]
      : []);
  const name =
    fullName(primary(names)) ||
    fields.name ||
    fields.emailAddresses?.[0]?.value ||
    primary(organizations)?.name ||
    fields.resourceName;
  if (!name) throw Error("Missing name in " + path);
  for (const birthday of fields.birthdays ?? []) validateBirthday(birthday);
  const ids = new Set<string>();
  for (const item of fields.followUps ?? []) {
    if (ids.has(item.id)) throw Error("Each follow-up needs a unique ID.");
    ids.add(item.id);
    epoch(item.opened);
    epoch(item.due);
    if (item.resolved !== undefined) epoch(item.resolved);
  }
  const {
    email,
    phone,
    emailAddresses,
    phoneNumbers,
    userDefined,
    role,
    organisation,
    ...metadata
  } = fields;
  const profile = {
    ...blankProfile(),
    interactions: [],
    followUps: [],
    ...metadata,
    resourceName: fields.resourceName ?? assignId(),
    name,
    names,
    organizations,
    emails: readMethods(
      "emails",
      [...(emailAddresses ?? []), ...(fields.emails ?? [])],
      email,
    ),
    phones: readMethods(
      "phones",
      [...(phoneNumbers ?? []), ...(fields.phones ?? [])],
      phone,
    ),
    urls: readMethods("urls", fields.urls),
    customFields: readMethods("customFields", [
      ...(userDefined ?? []),
      ...(fields.customFields ?? []),
    ]),
    ...readContactFields(fields, path),
    path,
    notes: source.slice(parts[0].length),
  };
  if (profile.relatedPeople.includes(profile.resourceName))
    throw Error("A contact cannot be related to itself.");
  return profile;
}

function storedFields(contact: Contact) {
  const { path, notes, name, ...values } = contact;
  const fields: Record<string, unknown> = { ...values };
  for (const kind of methodKinds) {
    delete fields[kind];
    if (values[kind].length)
      fields[methodInfo[kind].key] = storedMethods(kind, values[kind]);
  }
  for (const key of optionalLists) {
    if (!values[key].length) delete fields[key];
  }
  if (!values.names.length) delete fields.names;
  if (!values.avatarBackground) delete fields.avatarBackground;
  return fields;
}

export function writeContact(contact: Contact): string {
  const fields = storedFields(contact);
  checkFrontmatter(fields);
  return (
    "---\n" + stringify(fields, { lineWidth: 0 }) + "---\n" + contact.notes
  );
}

function withResourceName(source: string, id: string) {
  return source.replace(
    /^---(\r?\n)/,
    (_, newline: string) =>
      "---" + newline + "resourceName: " + JSON.stringify(id) + newline,
  );
}
const MS_PER_DAY = 86400000;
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
/** Resolved follow-ups, most recently resolved first. */
export const completed = (contact: Contact) =>
  contact.followUps
    .filter((item) => item.resolved)
    .sort((a, b) => b.resolved!.localeCompare(a.resolved!));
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
    ...contact.organizations.flatMap((org) => [
      org.name,
      org.title,
      org.department,
    ]),
    ...contact.names.map(fullName),
    ...methodKinds.flatMap((kind) =>
      contact[kind].flatMap((entry) => [entry.label, entry.value]),
    ),
    ...contact.groups,
    ...contact.tags,
  ]
    .join(" ")
    .toLocaleLowerCase();
  return match && text.includes(search.trim().toLocaleLowerCase());
}

export class MemoryContacts {
  readonly files: Map<string, string>;
  folder = "contacts";
  interval = 7;
  private readonly clock: () => string;
  constructor(seed: Record<string, string>, today: string | (() => string)) {
    this.files = new Map(Object.entries(seed));
    this.clock = typeof today === "function" ? today : () => today;
  }
  /** The current calendar date, evaluated on every read so deadlines roll over. */
  get today(): string {
    return this.clock();
  }
  list() {
    return [...this.files]
      .filter(
        ([path]) =>
          path.slice(0, path.lastIndexOf("/")) === this.folder &&
          path.endsWith(".md"),
      )
      .map(([path, source]) => {
        let assigned: string | undefined;
        const contact = readContact(
          path,
          source,
          () => (assigned = newResourceName()),
        );
        if (assigned) this.files.set(path, withResourceName(source, assigned));
        return contact;
      })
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
    const resourceName = existing?.resourceName || newResourceName();
    if (profile.relatedPeople.includes(resourceName))
      throw Error("A contact cannot be related to itself.");
    const names = profile.names;
    this.put(
      {
        interactions: [],
        followUps: [],
        ...existing,
        ...profile,
        emails: readMethods("emails", profile.emails),
        phones: readMethods("phones", profile.phones),
        urls: readMethods("urls", profile.urls),
        customFields: readMethods("customFields", profile.customFields),
        ...readContactFields(profile, path),
        resourceName,
        names:
          name !== fullName(primary(names)) &&
          (!existing || name !== existing.name)
            ? editedNames(names, name, primary(names) ?? {})
            : names,
        name,
        path,
      },
      existing,
    );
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
    const original = readContact(path, expected);
    const header = frontmatter.exec(source);
    const needsId = header && !parseDocument(header[1]).has("resourceName");
    const next = needsId
      ? withResourceName(source, original.resourceName || newResourceName())
      : source;
    const edited = readContact(path, next);
    if (
      edited.resourceName &&
      original.resourceName &&
      edited.resourceName !== original.resourceName
    )
      throw Error("The contact resourceName is permanent.");
    this.files.set(path, next);
  }
  private put(contact: Contact, base?: Contact) {
    const existing = this.files.get(contact.path);
    if (existing === undefined) {
      if (base) throw Error("This contact no longer exists.");
      const source = writeContact(contact);
      readContact(contact.path, source);
      this.files.set(contact.path, source);
      return;
    }
    const previous = readContact(contact.path, existing);
    const header = frontmatter.exec(existing)!;
    const document = parseDocument(header[1]);
    // Update owned fields in the existing YAML document so unrelated keys,
    // comments and scalar styles survive a form edit.
    if (!base || base.resourceName !== previous.resourceName)
      throw Error("The contact identity changed during editing.");
    const before = storedFields(base);
    const latest = storedFields(previous);
    const after = storedFields(contact);
    checkFrontmatter(after);
    for (const birthday of contact.birthdays) validateBirthday(birthday);
    const aliases: Record<string, string[]> = {
      names: ["name"],
      organizations: ["organisation", "role"],
      emailAddresses: ["email", "emails"],
      phoneNumbers: ["phone", "phones"],
      userDefined: ["customFields"],
    };
    for (const key of new Set([
      ...Object.keys(before),
      ...Object.keys(after),
    ])) {
      const oldValue = JSON.stringify(before[key]);
      const nextValue = JSON.stringify(after[key]);
      const currentValue = JSON.stringify(latest[key]);
      if (oldValue === nextValue || currentValue === nextValue) continue;
      if (oldValue !== currentValue)
        throw Error(
          key +
            " changed while you were editing. Reopen the contact to reconcile your draft.",
        );
      for (const alias of aliases[key] ?? []) {
        if (!isMap(document.contents)) continue;
        const pair = document.contents.items.find(
          (pair) => isScalar(pair.key) && pair.key.value === alias,
        );
        if (!pair) continue;
        // A comment immediately above an old key belongs to its YAML node.
        // Carry it forward when replacing that key with the People field.
        for (const node of [pair.key, pair.value]) {
          if (!isNode(node)) continue;
          const comments = [
            document.commentBefore,
            node.commentBefore,
            node.comment,
          ].filter(Boolean);
          if (comments.length) document.commentBefore = comments.join("\n");
        }
        document.delete(alias);
      }
      if (after[key] === undefined) document.delete(key);
      else document.set(key, after[key]);
    }
    const newline = header[0].startsWith("---\r\n") ? "\r\n" : "\n";
    const notesChanged = contact.notes !== base.notes;
    if (
      notesChanged &&
      previous.notes !== base.notes &&
      previous.notes !== contact.notes
    )
      throw Error("Notes changed while you were editing.");
    const next = [
      "---",
      document.toString({ lineWidth: 0 }).trimEnd().replaceAll("\n", newline),
      "---",
      notesChanged ? contact.notes : previous.notes,
    ].join(newline);
    readContact(contact.path, next);
    this.files.set(contact.path, next);
  }
  log(contact: Contact, interaction: Interaction) {
    if (epoch(interaction.date) > epoch(this.today))
      throw Error("Choose today or an earlier date.");
    this.put(
      {
        ...contact,
        interactions: [...contact.interactions, interaction],
      },
      contact,
    );
  }
  open(
    contact: Contact,
    topic: string,
    direction: Direction,
    due = addDays(this.today, this.interval),
  ) {
    if (!topic.trim()) throw Error("Enter a topic.");
    epoch(due);
    this.put(
      {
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
      },
      contact,
    );
  }
  /** Changes an open follow-up's topic, direction or due date in place. */
  edit(
    contact: Contact,
    id: string,
    changes: Partial<Pick<FollowUp, "topic" | "direction" | "due">>,
  ) {
    const topic = changes.topic?.trim();
    if (changes.topic !== undefined && !topic) throw Error("Enter a topic.");
    if (changes.due !== undefined) epoch(changes.due);
    this.put(
      {
        ...contact,
        followUps: contact.followUps.map((item) =>
          item.id === id && !item.resolved
            ? {
                ...item,
                ...changes,
                ...(topic !== undefined && { topic }),
              }
            : item,
        ),
      },
      contact,
    );
  }
  /**
   * Adds contacts to Favourites or a group, as a sidebar drop does.
   * Returns how many changed; ones already there are left untouched.
   */
  file(contacts: Contact[], target: DropTarget) {
    let changed = 0;
    for (const contact of contacts) {
      const next =
        target.kind === "favourites"
          ? contact.favourite
            ? null
            : { ...contact, favourite: true }
          : contact.groups.includes(target.group)
            ? null
            : { ...contact, groups: [...contact.groups, target.group] };
      if (!next) continue;
      this.save(next, contact);
      changed++;
    }
    return changed;
  }
  /** Moves a resolved follow-up back to pending. */
  reopen(contact: Contact, id: string) {
    this.put(
      {
        ...contact,
        followUps: contact.followUps.map((item) => {
          if (item.id !== id || !item.resolved) return item;
          const open = { ...item };
          delete open.resolved;
          return open;
        }),
      },
      contact,
    );
  }
  /** Deletes a follow-up outright, pending or resolved. */
  remove(contact: Contact, id: string) {
    this.put(
      {
        ...contact,
        followUps: contact.followUps.filter((item) => item.id !== id),
      },
      contact,
    );
  }
  resolve(contact: Contact, id: string) {
    this.put(
      {
        ...contact,
        followUps: contact.followUps.map((item) =>
          item.id === id && !item.resolved
            ? { ...item, resolved: this.today }
            : item,
        ),
      },
      contact,
    );
  }
}

type Maybe<T> = T | Promise<T>;
/**
 * The contract the shell drives. Reads are synchronous against the store's
 * current view; mutations may resolve asynchronously once the backing vault
 * has accepted them, so callers await them before reporting success.
 */
export interface ContactsStore {
  readonly today: string;
  readonly folder: string;
  readonly interval: number;
  list(): Contact[];
  source(path: string): string;
  save(profile: Profile, existing?: Contact): Maybe<string>;
  replaceSource(path: string, source: string, expected: string): Maybe<void>;
  log(contact: Contact, interaction: Interaction): Maybe<void>;
  open(
    contact: Contact,
    topic: string,
    direction: Direction,
    due?: string,
  ): Maybe<void>;
  edit(
    contact: Contact,
    id: string,
    changes: Partial<Pick<FollowUp, "topic" | "direction" | "due">>,
  ): Maybe<void>;
  resolve(contact: Contact, id: string): Maybe<void>;
  reopen(contact: Contact, id: string): Maybe<void>;
  remove(contact: Contact, id: string): Maybe<void>;
  file(contacts: Contact[], target: DropTarget): Maybe<number>;
  /** Called when contacts change outside the shell's own mutations. */
  subscribe?(listener: () => void): () => void;
}
