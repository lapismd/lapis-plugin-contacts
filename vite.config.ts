import { browserDependencies } from "./storybook-vite.ts";
import { svelte, vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { dedupe: ["svelte"] },
  optimizeDeps: browserDependencies,
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"],
        },
      },
      {
        extends: true,
        plugins: [
          svelte({ preprocess: vitePreprocess() }),
          storybookTest({ configDir: ".storybook" }),
        ],
        test: {
          name: "storybook",
          setupFiles: [".storybook/vitest.setup.ts"],
          testTimeout: 45000,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [
              { browser: "chromium", viewport: { width: 1400, height: 880 } },
            ],
          },
        },
      },
    ],
  },
});
