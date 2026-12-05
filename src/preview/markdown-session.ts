import { App, MemoryAppDatabase, MemoryVaultAdapter } from "@lapis-notes/api";
import { MarkdownPreview } from "@lapismd/mira/preview";
import { mount, unmount } from "svelte";
import type { MarkdownSession } from "../contacts/ContactMarkdownEditor.svelte";

// Each editor opens a snapshot of the current review store, including new contacts.
// Only the profile's validated Save action publishes a draft back to that store.
export async function previewMarkdownSession(
  files: Map<string, string>,
): Promise<MarkdownSession> {
  const id = "contacts-review-" + crypto.randomUUID();
  const app = new App({
    version: "0.1.0",
    adapter: new MemoryVaultAdapter(Object.fromEntries(files), {
      name: "Contacts",
      vaultId: id,
    }),
    appDatabase: new MemoryAppDatabase(id),
    markdownRenderer: async (value, target, sourcePath, owner) => {
      const preview = mount(MarkdownPreview, {
        target,
        props: { value, sourcePath, htmlPolicy: "safe", embed: true },
      });
      owner.register(() => {
        void unmount(preview);
      });
    },
  });
  async function dispose() {
    for (const plugin of app.plugins.corePlugins) await plugin.disable();
    await app.metadataCache.dispose({ persist: false });
    await app.workspace.disposeWorkspaceHost();
    await app.appDatabase.close();
  }
  try {
    const { MarkdownPlugin } = await import("@lapis-notes/markdown");
    app.plugins.registerCorePlugins([
      { plugin: MarkdownPlugin, enabledByDefault: true },
    ]);
    await app.vault.load();
    await app.configuration.load();
    await app.plugins.loadPlugins({
      communityPlugins: "disabled",
      optionalCorePlugins: "configured",
    });
    if (!app.plugins.plugins.has("markdown"))
      throw Error("The preview could not load the Lapis Markdown plugin.");
    await app.metadataCache.load();
    return { app, dispose };
  } catch (error) {
    await dispose();
    throw error;
  }
}
