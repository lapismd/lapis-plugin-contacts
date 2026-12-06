import { parse } from "yaml";
import {
  applyProjection,
  googleLinkOf,
  localProjection,
  personProjection,
  type GooglePerson,
} from "./google-person";
import {
  StaleContactError,
  updateContact,
  type PeopleTransport,
} from "./people-client";
import type { ContactFiles, ImportState } from "./people-import";

export type PushOutcome =
  | { kind: "pushed"; path: string; fields: string[] }
  /** Google changed the contact since the last import; import again first. */
  | { kind: "stale"; path: string };

export interface PushResult {
  outcomes: PushOutcome[];
  state: ImportState;
}

const asMap = (text: string) =>
  (text.trim() ? parse(text) : {}) as Record<string, unknown>;

/**
 * Send local edits to Google-owned fields of linked contacts. Only fields that
 * differ from the last imported snapshot are sent, and Google refuses the
 * edit when its copy changed, so a remote edit is never overwritten.
 */
export async function pushContacts(options: {
  transport: PeopleTransport;
  account: string;
  files: ContactFiles;
  state: ImportState;
  /** Contacts waiting for conflict review are left alone. */
  skip?: ReadonlySet<string>;
  sleep?: (ms: number) => Promise<void>;
}): Promise<PushResult> {
  const { transport, account, files } = options;
  const snapshots = { ...options.state.snapshots };
  const outcomes: PushOutcome[] = [];
  for (const file of files.list()) {
    if (options.skip?.has(file.path)) continue;
    const base = snapshots[file.path];
    if (base === undefined) continue;
    let link: ReturnType<typeof googleLinkOf>;
    let left: string;
    try {
      link = googleLinkOf(file.path, file.source);
      left = link ? localProjection(file.path, file.source) : "";
    } catch {
      continue; // An unreadable contact is reported by the store, not here.
    }
    if (!link || link.account !== account || !link.etag || left === base)
      continue;
    const mine = asMap(left);
    const was = asMap(base);
    const fields = [...new Set([...Object.keys(mine), ...Object.keys(was)])]
      .filter((key) => JSON.stringify(mine[key]) !== JSON.stringify(was[key]))
      .sort();
    const edit: GooglePerson = {
      resourceName: link.resourceName,
      etag: link.etag,
      ...Object.fromEntries(
        fields.flatMap((k) => (k in mine ? [[k, mine[k]]] : [])),
      ),
    };
    try {
      const updated = await updateContact(transport, edit, fields, {
        sleep: options.sleep,
      });
      const right = personProjection(updated, left);
      await files.write(
        file.path,
        applyProjection(file.path, file.source, right, updated, account),
        file.source,
      );
      snapshots[file.path] = right;
      outcomes.push({ kind: "pushed", path: file.path, fields });
    } catch (error) {
      if (!(error instanceof StaleContactError)) throw error;
      outcomes.push({ kind: "stale", path: file.path });
    }
  }
  return { outcomes, state: { ...options.state, snapshots } };
}
