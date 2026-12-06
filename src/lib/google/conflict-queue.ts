import type { GooglePerson } from "./google-person";
import { resolveConflict } from "./reconcile";
import type { ContactFiles, ImportOutcome, ImportState } from "./people-import";

/** One contact whose Google and local fields both changed the same lines. */
export interface GoogleConflict {
  path: string;
  person: string;
  account: string;
  left: string;
  base: string;
  right: string;
  remote: GooglePerson;
}

type Listener = (entries: readonly GoogleConflict[]) => void;

/**
 * Conflicts waiting for review. A newer import of the same contact replaces
 * its entry; resolving writes the reviewed text and advances the snapshot.
 */
export class GoogleConflictQueue {
  #entries = new Map<string, GoogleConflict>();
  #listeners = new Set<Listener>();

  constructor(
    private readonly files: ContactFiles,
    private readonly state: {
      get(): ImportState;
      set(next: ImportState): void | Promise<void>;
    },
  ) {}

  get entries(): readonly GoogleConflict[] {
    return [...this.#entries.values()];
  }

  subscribe(listener: Listener) {
    this.#listeners.add(listener);
    listener(this.entries);
    return () => void this.#listeners.delete(listener);
  }

  #emit() {
    for (const listener of this.#listeners) listener(this.entries);
  }

  /** Queue the conflicts from an import; drop entries for contacts that no longer conflict. */
  record(outcomes: readonly ImportOutcome[], account: string) {
    const conflicting = new Set<string>();
    for (const outcome of outcomes) {
      if (outcome.kind !== "conflict") {
        if ("path" in outcome) this.#entries.delete(outcome.path);
        continue;
      }
      conflicting.add(outcome.path);
      this.#entries.set(outcome.path, {
        path: outcome.path,
        person: outcome.person,
        account,
        left: outcome.left,
        base: outcome.base,
        right: outcome.right,
        remote: outcome.remote,
      });
    }
    this.#emit();
  }

  /** Write the reviewed Google fields; the vault changes only if the file is unchanged. */
  async resolve(path: string, resolved: string) {
    const entry = this.#entries.get(path);
    if (!entry) throw Error("There is no conflict to resolve for " + path);
    const local = this.files.list().find((file) => file.path === path);
    if (!local) throw Error("The contact file no longer exists.");
    const source = resolveConflict(
      {
        path,
        local: local.source,
        person: entry.remote,
        account: entry.account,
      },
      resolved,
    );
    await this.files.write(path, source, local.source);
    const current = this.state.get();
    await this.state.set({
      ...current,
      // The remote side is now imported, so the next import diffs against it.
      snapshots: { ...current.snapshots, [path]: entry.right },
    });
    this.#entries.delete(path);
    this.#emit();
  }

  /** Forget a conflict without writing; the next import reports it again. */
  dismiss(path: string) {
    if (this.#entries.delete(path)) this.#emit();
  }
}
