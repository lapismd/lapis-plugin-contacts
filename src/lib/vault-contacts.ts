import type { EventRef, TAbstractFile, TFile, Vault } from "@lapis-notes/api";
import {
  MemoryContacts,
  readContact,
  folderPath,
  type Contact,
  type ContactsStore,
  type Direction,
  type Interaction,
  type Profile,
} from "../contacts/model";
import type { DropTarget } from "../contacts/contact-selection";

export type ContactProblem = { path: string; message: string };

const isMarkdown = (path: string) => path.toLowerCase().endsWith(".md");
const parentOf = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));

/**
 * A contacts directory backed by Markdown files in the owning App's vault.
 *
 * Reads are served from a cache of the configured folder, kept current by
 * vault events. Each mutation runs the same validated, frontmatter-preserving
 * update as the in-memory store against that cache, then writes the changed
 * files with a compare-and-write against what the store last read. If a write
 * is refused the cache is restored, so a failed or conflicting write leaves
 * the on-disk content untouched and the caller's draft intact.
 */
export class VaultContacts implements ContactsStore {
  private readonly core: MemoryContacts;
  /** Malformed files in the folder; the rest of the directory stays usable. */
  problems: ContactProblem[] = [];
  private tail: Promise<unknown> = Promise.resolve();
  private readonly listeners = new Set<() => void>();
  private refs: EventRef<any, any>[] = [];
  private reported = new Set<string>();

  constructor(
    private readonly vault: Vault,
    today: () => string,
    private readonly onProblem: (problem: ContactProblem) => void = () => {},
  ) {
    this.core = new MemoryContacts({}, today);
  }
  private get files() {
    return this.core.files;
  }
  get today() {
    return this.core.today;
  }
  get folder() {
    return this.core.folder;
  }
  get interval() {
    return this.core.interval;
  }
  source(path: string) {
    return this.core.source(path);
  }

  /** Reads the configured folder and starts following vault changes. */
  async start(): Promise<() => void> {
    await this.reload();
    const vault = this.vault;
    const changed = (file: TAbstractFile, oldPath?: string) =>
      this.enqueue(() => this.refresh(file.path, oldPath));
    this.refs = [
      vault.on("create", (f) => changed(f)),
      vault.on("modify", (f) => changed(f)),
      vault.on("delete", (f) => changed(f)),
      vault.on("rename", (f, oldPath) => changed(f, oldPath)),
    ];
    return () => this.stop();
  }

  stop() {
    for (const ref of this.refs) ref.dispatcher.offref(ref);
    this.refs = [];
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) listener();
  }

  /** Sets the folder and interval before the first read. */
  configure(folder: string, interval: number) {
    this.core.configure(folder, interval);
  }

  /** Applies new settings and re-reads the folder. Files are never moved. */
  async apply(folder: string, interval: number) {
    this.core.configure(folder, interval);
    await this.reload();
  }

  async reload() {
    await this.enqueue(async () => {
      this.files.clear();
      const names = new Set<string>();
      for (const file of this.vault.getMarkdownFiles()) {
        if (parentOf(file.path) !== this.folder) continue;
        names.add(file.path);
        this.files.set(file.path, await this.vault.read(file));
      }
      this.problems = [];
      this.notify();
    });
  }

  list(): Contact[] {
    const contacts: Contact[] = [];
    const problems: ContactProblem[] = [];
    for (const [path, source] of [...this.files]) {
      if (parentOf(path) !== this.folder || !isMarkdown(path)) continue;
      try {
        let assigned = false;
        const contact = readContact(path, source, () => {
          assigned = true;
          return "contacts/" + crypto.randomUUID();
        });
        if (assigned) this.adoptIdentity(contact);
        contacts.push(contact);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        problems.push({ path, message });
        const key = path + "\n" + source.length + message;
        if (!this.reported.has(key)) {
          this.reported.add(key);
          this.onProblem({ path, message });
        }
      }
    }
    this.problems = problems;
    return contacts.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Persists a missing permanent identity without disturbing other fields. */
  private adoptIdentity(contact: Contact) {
    const path = contact.path;
    void this.enqueue(async () => {
      const current = this.files.get(path);
      if (current === undefined || /^resourceName:/m.test(current)) return;
      const next = current.replace(
        /^---(\r?\n)/,
        (_, nl: string) =>
          "---" +
          nl +
          "resourceName: " +
          JSON.stringify(contact.resourceName) +
          nl,
      );
      this.files.set(path, next);
      try {
        await this.write(path, next, current);
      } catch (error) {
        this.files.set(path, current);
        this.report(path, error);
      }
    });
  }

  private report(path: string, error: unknown) {
    this.onProblem({
      path,
      message: error instanceof Error ? error.message : String(error),
    });
  }

  private async refresh(path: string, oldPath?: string) {
    let changed = false;
    if (oldPath !== undefined && this.files.delete(oldPath)) changed = true;
    const file = this.vault.getFileByPath(path);
    const inFolder = isMarkdown(path) && parentOf(path) === this.folder;
    if (file && inFolder) {
      const source = await this.vault.read(file);
      if (this.files.get(path) !== source) {
        this.files.set(path, source);
        changed = true;
      }
    } else if (this.files.delete(path)) changed = true;
    if (changed) this.notify();
  }

  private enqueue<T>(task: () => T | Promise<T>): Promise<T> {
    const run = this.tail.then(task);
    this.tail = run.catch(() => undefined);
    return run;
  }

  /** Writes one file, refusing when the vault changed since it was read. */
  private async write(path: string, source: string, expected?: string) {
    const vault = this.vault;
    const file = vault.getFileByPath(path);
    if (!file) {
      if (expected !== undefined)
        throw Error("This contact was deleted while you were editing.");
      await vault.mkpath(parentOf(path));
      if (vault.supportsExclusiveCreate)
        await vault.createExclusive(path, source);
      else if (await vault.exists(path))
        throw Error("A file named " + path + " already exists.");
      else await vault.create(path, source);
      return;
    }
    if (expected === undefined)
      throw Error("A file named " + path + " already exists.");
    if (vault.supportsConditionalTextWrites)
      await vault.modifyIfUnchanged(file as TFile, source, expected);
    else if ((await vault.read(file)) !== expected)
      throw Error("This contact changed on disk. Reopen it to see the latest.");
    else await vault.modify(file, source);
  }

  private mutate<T>(run: () => T): Promise<T> {
    return this.enqueue(async () => {
      const before = new Map(this.files);
      let result: T;
      try {
        result = run();
        for (const [path, source] of this.files)
          if (before.get(path) !== source)
            await this.write(path, source, before.get(path));
      } catch (error) {
        this.files.clear();
        for (const [path, source] of before) this.files.set(path, source);
        // Pick up whatever really is on disk after a conflict.
        await this.reconcile([...before.keys()]);
        throw error;
      }
      this.notify();
      return result;
    });
  }

  private async reconcile(paths: string[]) {
    for (const path of paths) await this.refresh(path).catch(() => undefined);
  }

  save(profile: Profile, existing?: Contact) {
    return this.mutate(() => this.core.save(profile, existing));
  }
  replaceSource(path: string, source: string, expected: string) {
    return this.mutate(() => this.core.replaceSource(path, source, expected));
  }
  log(contact: Contact, interaction: Interaction) {
    return this.mutate(() => this.core.log(contact, interaction));
  }
  open(contact: Contact, topic: string, direction: Direction, due?: string) {
    return this.mutate(() => this.core.open(contact, topic, direction, due));
  }
  edit(
    contact: Contact,
    id: string,
    changes: Parameters<MemoryContacts["edit"]>[2],
  ) {
    return this.mutate(() => this.core.edit(contact, id, changes));
  }
  resolve(contact: Contact, id: string) {
    return this.mutate(() => this.core.resolve(contact, id));
  }
  reopen(contact: Contact, id: string) {
    return this.mutate(() => this.core.reopen(contact, id));
  }
  remove(contact: Contact, id: string) {
    return this.mutate(() => this.core.remove(contact, id));
  }
  file(contacts: Contact[], target: DropTarget) {
    return this.mutate(() => this.core.file(contacts, target));
  }
}

export { folderPath };
