import {
  App,
  installApplicationCompatibility,
  MemoryAppDatabase,
  MemoryVaultAdapter,
  registerDefaultDailyDocumentProvider,
} from "@lapis-notes/api";
import { FileExplorerPlugin } from "@lapis-notes/file-explorer";
import { MarkdownPlugin } from "@lapis-notes/markdown";
import { SearchPlugin } from "@lapis-notes/search";
import { ContactsPlugin } from "../../lib";
import { REVIEW_DATE, previewFiles } from "../fixtures";

const leaf = (
  id: string,
  title: string,
  icon: string,
  type: string,
  state: Record<string, unknown> = {},
) => ({ id, type: "leaf", state: { type, state, icon, title } });

const tabs = (id: string, children: unknown[]) => ({
  id: id + "-split",
  type: "split",
  direction: "vertical",
  sizes: [100],
  children: [{ id, type: "tabs", stacked: false, currentTab: 0, children }],
});

/** Contacts in the main area, Files on the left and Search on the right. */
function workspaceLayout(sidebars: boolean) {
  return {
    main: tabs("contacts-tabs", [
      leaf("contacts-home", "Contacts", "contact", "contacts"),
    ]),
    left: {
      ...tabs("left-tabs", [
        leaf("file-explorer", "Files", "folder-closed", "file-explorer"),
      ]),
      id: "left",
      width: sidebars ? "16rem" : "0px",
    },
    right: {
      ...tabs("right-tabs", [leaf("search", "Search", "search", "search")]),
      id: "right",
      width: "0px",
    },
    bottom: {
      id: "bottom",
      type: "tabs",
      currentTab: 0,
      children: [],
      height: "0px",
    },
    floating: [],
    active: "contacts-home",
  };
}

export type ShellOptions = {
  /** Show the Files sidebar beside Contacts, as in a typical vault. */
  sidebars?: boolean;
  /** Extra files merged over the review vault. */
  files?: Record<string, string>;
  /** Start with the plugin disabled so a story can enable it. */
  enabled?: boolean;
};

export async function bootContactsShell(options: ShellOptions = {}) {
  const { sidebars = true, files = {}, enabled = true } = options;
  const id = "contacts-shell-" + crypto.randomUUID();
  const app = new App({
    version: "0.0.1-story",
    configPath: ".lapis/app.json",
    adapter: new MemoryVaultAdapter(
      {
        ".lapis/app.json": JSON.stringify({
          "editor.defaultViewForNewTabs": "editing",
          "appearence.interface.showTabTitleBar": true,
          "workspace.fileExplorer.autoRevealCurrentFile": true,
        }),
        ".lapis/workspace.json": JSON.stringify(workspaceLayout(sidebars)),
        ...previewFiles(),
        ...files,
      },
      { name: "Studio", vaultId: id, clock: 1_700_000_000_000 },
    ),
    appDatabase: new MemoryAppDatabase(id),
    workspaceShell: { application: { name: "Lapis Notes" } },
    markdownRenderer: async () => {},
  });
  const releaseCompatibility = installApplicationCompatibility(app);
  const dailyDocuments = registerDefaultDailyDocumentProvider(app);
  app.plugins.registerCorePlugins([
    { plugin: MarkdownPlugin, required: false, enabledByDefault: true },
    { plugin: FileExplorerPlugin, required: false, enabledByDefault: true },
    { plugin: SearchPlugin, required: false, enabledByDefault: true },
    {
      plugin: ContactsPlugin,
      required: false,
      enabledByDefault: enabled,
      distribution: "first-party-external",
    },
  ]);
  await app.vault.load();
  await app.configuration.load();
  await app.plugins.loadPlugins({
    communityPlugins: "disabled",
    optionalCorePlugins: "configured",
  });
  const contacts = app.plugins.plugins.get("contacts");
  if (enabled) {
    if (!(contacts instanceof ContactsPlugin))
      throw Error(
        "The Contacts workspace fixture could not resolve ContactsPlugin.",
      );
    contacts.clock = () => new Date(`${REVIEW_DATE}T12:00:00`);
  }
  const stopWatchingMetadata = app.metadataTypeManager.trackChanges();
  await app.metadataCache.load();
  await app.workspace.loadLayout();
  return {
    app,
    dispose: async () => {
      stopWatchingMetadata();
      for (const plugin of [...app.plugins.corePlugins].reverse())
        await plugin.disable().catch(() => undefined);
      await app.workspace.disposeWorkspaceHost();
      await app.appDatabase.close();
      dailyDocuments.dispose();
      releaseCompatibility();
    },
  };
}
