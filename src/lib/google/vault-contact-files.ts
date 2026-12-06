import type { Vault } from "@lapis-notes/api";
import type { ContactFiles } from "./people-import";
import type { VaultContacts } from "../vault-contacts";

const vaultPath = (path: string) => path.replace(/^\/+/, "");

/**
 * The importer's view of the vault: the contacts the store already read, with
 * guarded writes through it, and new files created beside them.
 */
export function vaultContactFiles(
  vault: Vault,
  store: VaultContacts,
): ContactFiles {
  const taken = new Set<string>();
  return {
    list: () =>
      store.list().flatMap((contact) => {
        const source = store.source(contact.path);
        return source === undefined ? [] : [{ path: contact.path, source }];
      }),
    async create(path, source) {
      const wanted = vaultPath(path);
      let used = wanted;
      for (let n = 2; vault.getFileByPath(used) || taken.has(used); n++)
        used = wanted.replace(/\.md$/, "-" + n + ".md");
      taken.add(used);
      await vault.create(used, source);
      return used;
    },
    write: async (path, source, expected) => {
      await store.replaceSource(path, source, expected);
    },
  };
}
