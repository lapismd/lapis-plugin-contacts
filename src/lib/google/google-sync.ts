import type { PluginOAuth } from "@lapis-notes/api";
import type { GoogleLink } from "../contacts-settings";
import { GoogleConflictQueue } from "./conflict-queue";
import type { PeopleTransport } from "./people-client";
import { pushContacts, type PushOutcome } from "./people-push";
import {
  importContacts,
  type ContactFiles,
  type ImportOutcome,
} from "./people-import";

export const GOOGLE_PROVIDER = "google";
export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/contacts.readonly",
];
export const GOOGLE_WRITE_SCOPES = ["https://www.googleapis.com/auth/contacts"];

export interface SyncSummary {
  created: number;
  merged: number;
  unchanged: number;
  conflicts: number;
  deleted: number;
  ambiguous: number;
  pushed: number;
  stale: number;
}

export function summarise(
  outcomes: readonly (ImportOutcome | PushOutcome)[],
): SyncSummary {
  const summary: SyncSummary = {
    created: 0,
    merged: 0,
    unchanged: 0,
    conflicts: 0,
    deleted: 0,
    ambiguous: 0,
    pushed: 0,
    stale: 0,
  };
  for (const outcome of outcomes) {
    if (outcome.kind === "conflict") summary.conflicts++;
    else summary[outcome.kind]++;
  }
  return summary;
}

export class GoogleSyncUnavailable extends Error {
  override name = "GoogleSyncUnavailable";
}

/**
 * Links a Google account through the host's OAuth and imports its contacts.
 * The plugin holds the connection handle and import state, never a token.
 */
export class GoogleSync {
  #running: Promise<SyncSummary> | undefined;

  constructor(
    private readonly deps: {
      /** The host's OAuth, or undefined when the host does not provide it. */
      oauth: () => PluginOAuth | undefined;
      files: ContactFiles;
      folder: () => string;
      link: () => GoogleLink | undefined;
      saveLink: (link: GoogleLink | undefined) => Promise<void>;
      queue: GoogleConflictQueue;
      sleep?: (ms: number) => Promise<void>;
    },
  ) {}

  get available() {
    return this.deps.oauth() !== undefined;
  }
  get link() {
    return this.deps.link();
  }

  #oauth() {
    const oauth = this.deps.oauth();
    if (!oauth)
      throw new GoogleSyncUnavailable(
        "This host does not provide Google sign-in for plugins.",
      );
    return oauth;
  }

  /** Run consent in the host and remember the account. */
  async connect(options: { write?: boolean } = {}): Promise<GoogleLink> {
    const connection = await this.#oauth().connect({
      provider: GOOGLE_PROVIDER,
      scopes: options.write ? GOOGLE_WRITE_SCOPES : GOOGLE_SCOPES,
    });
    const link: GoogleLink = {
      connectionId: connection.id,
      account: connection.account.email ?? connection.account.id,
      ...(options.write && { write: true }),
      state: { snapshots: {} },
    };
    await this.deps.saveLink(link);
    return link;
  }

  /** Import now; a second call while one runs shares its result. */
  sync(): Promise<SyncSummary> {
    return (this.#running ??= this.#sync().finally(() => {
      this.#running = undefined;
    }));
  }

  async #sync(): Promise<SyncSummary> {
    const oauth = this.#oauth();
    const link = this.deps.link();
    if (!link) throw new GoogleSyncUnavailable("Link a Google account first.");
    const transport: PeopleTransport = (url, init) =>
      oauth.fetch(link.connectionId, url, init);
    const result = await importContacts({
      transport,
      account: link.account,
      folder: this.deps.folder(),
      files: this.deps.files,
      state: link.state,
      sleep: this.deps.sleep,
    });
    let state = result.state;
    await this.deps.saveLink({ ...link, state });
    this.deps.queue.record(result.outcomes, link.account);
    const outcomes: (ImportOutcome | PushOutcome)[] = [...result.outcomes];
    if (link.write) {
      const pushed = await pushContacts({
        transport,
        account: link.account,
        files: this.deps.files,
        state,
        skip: new Set(this.deps.queue.entries.map((entry) => entry.path)),
        sleep: this.deps.sleep,
      });
      state = pushed.state;
      outcomes.push(...pushed.outcomes);
      await this.deps.saveLink({ ...link, state });
    }
    return summarise(outcomes);
  }

  /** Revoke the account in the host and forget the import state. */
  async disconnect(): Promise<void> {
    const link = this.deps.link();
    if (!link) return;
    await this.#oauth().disconnect(link.connectionId);
    await this.deps.saveLink(undefined);
    for (const entry of this.deps.queue.entries)
      this.deps.queue.dismiss(entry.path);
  }
}
