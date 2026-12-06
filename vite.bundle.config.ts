import { createRequire } from "node:module";
import { rendererHostModulePlugin } from "@lapis-notes/api/build/vite";
import { pluginHostModuleRegistry } from "@lapis-notes/api/plugin-host-modules";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

const require = createRequire(import.meta.url);
const sharedDependencies = new Set<string>(
  require("./manifest.json").lapis.runtime.entries.workspace.sharedDependencies,
);

// Builds the installable runtime: one ES module plus its stylesheet. Only the
// host modules the manifest declares stay external; the host supplies them.
export default defineConfig({
  base: "./",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  plugins: [
    rendererHostModulePlugin({
      mode: "plugin",
      svelteVersion: require("svelte/package.json").version,
    }),
    svelte(),
  ],
  build: {
    target: "es2022",
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: "src/lib/index.ts",
      formats: ["es"],
      fileName: () => "index.js",
      cssFileName: "styles",
    },
    rollupOptions: {
      external: (specifier) => {
        const hosts: Record<
          string,
          { public: boolean; platforms: readonly string[] }
        > = pluginHostModuleRegistry;
        const host = hosts[specifier];
        return (
          sharedDependencies.has(specifier) &&
          /^(?:@lapis-notes\/api(?:$|\/)|@lapismd\/design-core(?:$|\/)|@codemirror\/(?:state|view)$)/.test(
            specifier,
          ) &&
          Boolean(host?.public && host.platforms.includes("web"))
        );
      },
    },
  },
});
