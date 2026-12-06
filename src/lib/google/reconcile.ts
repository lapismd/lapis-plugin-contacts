import { assembleThreeWayMerge } from "@lapismd/design-core/diff";
import { readContact } from "../../contacts/model";
import {
  applyProjection,
  localProjection,
  personProjection,
  type GooglePerson,
} from "./google-person";

export interface ReconcileInput {
  /** Vault path of the linked contact. */
  path: string;
  /** The contact file as it is now. */
  local: string;
  /** The Google fields last imported (`snapshot` from the previous result). */
  base?: string;
  person: GooglePerson;
  account: string;
  /** Person fields that were requested; others are treated as not read. */
  readMask?: readonly string[];
}

export type Reconciliation =
  /** Nothing changed on either side. */
  | { kind: "unchanged"; snapshot: string }
  /** Every difference merged without conflict; write `source`. */
  | { kind: "merged"; source: string; snapshot: string }
  /** Both sides changed the same lines; review with a three-way merge. */
  | {
      kind: "conflict";
      left: string;
      base: string;
      right: string;
      unresolved: number;
      snapshot: string;
    }
  /** Google reports the contact as deleted; the caller decides what to do. */
  | { kind: "deleted" };

/**
 * Three-way reconcile the Google-owned fields of one linked contact. Only
 * those fields are merged, so Lapis-owned data cannot conflict or be lost.
 */
export function reconcile(input: ReconcileInput): Reconciliation {
  const { path, local, person, account } = input;
  if (person.metadata?.deleted) return { kind: "deleted" };
  const left = localProjection(path, local);
  const right = personProjection(person, left, input.readMask);
  const base = input.base ?? "";
  const model = assembleThreeWayMerge(left, base, right);
  if (model.unresolvedConflictCount > 0)
    return {
      kind: "conflict",
      left,
      base,
      right,
      unresolved: model.unresolvedConflictCount,
      snapshot: right,
    };
  const source = applyProjection(path, local, model.base, person, account);
  return source === local || sameContact(path, source, local)
    ? { kind: "unchanged", snapshot: right }
    : { kind: "merged", source, snapshot: right };
}

function sameContact(path: string, a: string, b: string) {
  try {
    return (
      JSON.stringify(readContact(path, a)) ===
      JSON.stringify(readContact(path, b))
    );
  } catch {
    return false;
  }
}

/** Write the text a reviewer resolved in the three-way merge editor. */
export function resolveConflict(
  input: Pick<ReconcileInput, "path" | "local" | "person" | "account">,
  resolved: string,
) {
  return applyProjection(
    input.path,
    input.local,
    resolved,
    input.person,
    input.account,
  );
}

export type Match =
  | { kind: "linked"; path: string }
  | { kind: "ambiguous"; paths: string[] }
  | { kind: "none" };

/**
 * Find the local contact for a Person: the account-scoped link first, then
 * shared email addresses, which are never linked without a decision.
 */
export function matchContact(
  files: readonly { path: string; source: string }[],
  person: GooglePerson,
  account: string,
): Match {
  const contacts = files.flatMap(({ path, source }) => {
    try {
      return [{ path, contact: readContact(path, source, () => path) }];
    } catch {
      return [];
    }
  });
  const linked = contacts.find(({ contact }) => {
    const google = (
      contact as { google?: { resourceName?: string; account?: string } }
    ).google;
    return (
      google?.resourceName === person.resourceName && google.account === account
    );
  });
  if (linked) return { kind: "linked", path: linked.path };
  const emails = new Set(
    (person.emailAddresses ?? []).flatMap((entry) => {
      const value = (entry as { value?: string })?.value;
      return value ? [value.trim().toLowerCase()] : [];
    }),
  );
  const paths = contacts
    .filter(({ contact }) =>
      contact.emails.some((email) => emails.has(email.value.toLowerCase())),
    )
    .map(({ path }) => path);
  return paths.length ? { kind: "ambiguous", paths } : { kind: "none" };
}
