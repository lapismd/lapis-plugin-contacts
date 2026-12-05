import { browserDependencies } from "../storybook-vite.ts";
import type { StorybookConfig } from "@storybook/svelte-vite";
import { svelte, vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { mergeConfig } from "vite";
import { mkdirSync } from "node:fs";
mkdirSync(".local/visual-delta/artifacts", { recursive: true });
const config: StorybookConfig = {
  framework: "@storybook/svelte-vite",
  stories: ["../src/**/*.stories.ts"],
  addons: [
    {
      name: "@lapismd/storybook-addon-visual-delta",
      options: {
        visualDelta: {
          snapshotDir: ".local/visual-delta/artifacts",
          readOnly: true,
          affectedTests: false,
        },
      },
    },
    "@storybook/addon-themes",
    "@storybook/addon-a11y",
    "@storybook/addon-vitest",
  ],
  viteFinal: async (config) => {
    const next = mergeConfig(config, {
      resolve: { dedupe: ["svelte"] },
      build: { target: "esnext" },
      optimizeDeps: browserDependencies,
    });
    next.plugins = [
      ...(!process.env.VITEST
        ? [svelte({ preprocess: vitePreprocess() })]
        : []),
      ...(next.plugins ?? []),
      tailwindcss(),
    ];
    return next;
  },
};
export default config;
