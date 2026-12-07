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

/** An imported contact that needs a person to decide; nothing was changed for it. */
export type SyncAttention =
  | { kind: "ambiguous"; person: string; paths: readonly string[] }
  | { kind: "deleted"; person: string; paths: readonly string[] };

export function attentionOf(
  outcomes: readonly (ImportOutcome | PushOutcome)[],
): SyncAttention[] {
  const items: SyncAttention[] = [];
  for (const outcome of outcomes) {
    if (outcome.kind === "ambiguous")
      items.push({
        kind: "ambiguous",
        person: outcome.person,
        paths: outcome.paths,
      });
    else if (outcome.kind === "deleted")
      items.push({
        kind: "deleted",
        person: outcome.person,
        paths: [outcome.path],
      });
  }
  return items;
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
  #listeners = new Set<() => void>();
  #attention: SyncAttention[] = [];
  #summary: SyncSummary | undefined;
  #syncedAt: number | undefined;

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
  /** Whether an import is running right now. */
  get busy() {
    return this.#running !== undefined;
  }
  /** Contacts the last import left for a person to decide. */
  get attention(): readonly SyncAttention[] {
    return this.#attention;
  }
  get lastSummary() {
    return this.#summary;
  }
  get lastSyncedAt() {
    return this.#syncedAt;
  }
  /** Notified when the link, a running import or its outcome changes. */
  subscribe(listener: () => void) {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }
  #emit() {
    for (const listener of this.#listeners) listener();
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
    this.#emit();
    return link;
  }

  /** Import now; a second call while one runs shares its result. */
  sync(): Promise<SyncSummary> {
    if (!this.#running) {
      this.#running = this.#sync().finally(() => {
        this.#running = undefined;
        this.#emit();
      });
      this.#emit();
    }
    return this.#running;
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
    this.#attention = attentionOf(outcomes);
    this.#summary = summarise(outcomes);
    this.#syncedAt = Date.now();
    return this.#summary;
  }

  /** Revoke the account in the host and forget the import state. */
  async disconnect(): Promise<void> {
    const link = this.deps.link();
    if (!link) return;
    await this.#oauth().disconnect(link.connectionId);
    await this.deps.saveLink(undefined);
    for (const entry of this.deps.queue.entries)
      this.deps.queue.dismiss(entry.path);
    this.#attention = [];
    this.#summary = undefined;
    this.#syncedAt = undefined;
    this.#emit();
  }
}
