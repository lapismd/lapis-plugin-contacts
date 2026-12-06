import { blankProfile, writeContact } from "../../contacts/model";
import {
  applyProjection,
  personProjection,
  type GooglePerson,
} from "./google-person";
import { listConnections, type PeopleTransport } from "./people-client";
import { matchContact, reconcile } from "./reconcile";

/** The vault, as the importer sees it. */
export interface ContactFiles {
  list(): { path: string; source: string }[];
  /** Creates the file at the given path or a free sibling; returns the path used. */
  create(path: string, source: string): Promise<string>;
  /** Replaces `expected` with `source`, or rejects when the file changed. */
  write(path: string, source: string, expected: string): Promise<void>;
}

/** Durable per-account state; the caller persists it between imports. */
export interface ImportState {
  syncToken?: string;
  /** The last imported Google fields, by local contact path. */
  snapshots: Record<string, string>;
}

export type ImportOutcome =
  | {
      kind: "created" | "merged" | "unchanged" | "deleted";
      person: string;
      path: string;
    }
  | {
      kind: "conflict";
      person: string;
      path: string;
      left: string;
      base: string;
      right: string;
      remote: GooglePerson;
    }
  /** Several local contacts share an email; someone must choose. */
  | { kind: "ambiguous"; person: string; paths: string[] };

export interface ImportResult {
  outcomes: ImportOutcome[];
  state: ImportState;
  fullResync: boolean;
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "contact";

function displayName(person: GooglePerson) {
  const name = person.names?.[0] as
    | { displayName?: string; givenName?: string; familyName?: string }
    | undefined;
  return (
    name?.displayName ||
    [name?.givenName, name?.familyName].filter(Boolean).join(" ") ||
    (person.emailAddresses?.[0] as { value?: string } | undefined)?.value ||
    "contact"
  );
}

/** A new contact file for a Person that has no local contact yet. */
export function contactFromPerson(person: GooglePerson, account: string) {
  const blank = writeContact({
    ...blankProfile(),
    name: displayName(person),
    path: "",
    resourceName: "contacts/" + crypto.randomUUID(),
    interactions: [],
    followUps: [],
  });
  return applyProjection(
    "new.md",
    blank,
    personProjection(person, ""),
    person,
    account,
  );
}

/**
 * Import the connections the People API returns: link, merge or create each
 * Person and report what needs review. Nothing is written for a conflict.
 */
export async function importContacts(options: {
  transport: PeopleTransport;
  account: string;
  folder: string;
  files: ContactFiles;
  state: ImportState;
  sleep?: (ms: number) => Promise<void>;
}): Promise<ImportResult> {
  const { transport, account, folder, files } = options;
  const listed = await listConnections(transport, {
    syncToken: options.state.syncToken,
    sleep: options.sleep,
  });
  const snapshots = { ...options.state.snapshots };
  const outcomes: ImportOutcome[] = [];
  for (const person of listed.people) {
    const match = matchContact(files.list(), person, account);
    if (match.kind === "ambiguous") {
      outcomes.push({
        kind: "ambiguous",
        person: person.resourceName,
        paths: match.paths,
      });
      continue;
    }
    if (match.kind === "none") {
      if (person.metadata?.deleted) continue;
      const path = await files.create(
        folder.replace(/\/$/, "") + "/" + slug(displayName(person)) + ".md",
        contactFromPerson(person, account),
      );
      snapshots[path] = personProjection(person, "");
      outcomes.push({ kind: "created", person: person.resourceName, path });
      continue;
    }
    const local = files.list().find((file) => file.path === match.path)!;
    const result = reconcile({
      path: match.path,
      local: local.source,
      base: snapshots[match.path],
      person,
      account,
    });
    if (result.kind === "deleted") {
      outcomes.push({
        kind: "deleted",
        person: person.resourceName,
        path: match.path,
      });
    } else if (result.kind === "conflict") {
      outcomes.push({
        kind: "conflict",
        person: person.resourceName,
        path: match.path,
        left: result.left,
        base: result.base,
        right: result.right,
        remote: person,
      });
    } else {
      if (result.kind === "merged")
        await files.write(match.path, result.source, local.source);
      snapshots[match.path] = result.snapshot;
      outcomes.push({
        kind: result.kind,
        person: person.resourceName,
        path: match.path,
      });
    }
  }
  return {
    outcomes,
    fullResync: listed.fullResync,
    state: {
      syncToken: listed.nextSyncToken ?? options.state.syncToken,
      snapshots,
    },
  };
}
