// Compile Svelte sources with the app's renderer and prebundle the CommonJS
// dependencies used by Mira's Markdown pipeline before the browser starts.
export const browserDependencies = {
  noDiscovery: true,
  exclude: [
    "@lapismd/design-core",
    "@lapismd/mira",
    "@lapis-notes/api",
    "@lapis-notes/ui",
    "@lapis-notes/markdown",
  ],
  include: [
    "@lapis-notes/api > @iconify/utils",
    "@lapis-notes/api > eventemitter3",
    "@lapis-notes/api > @iconify/utils > debug",
    "@lapis-notes/markdown > @lapismd/mira-plugin-mermaid > mermaid",
    "aria-query",
    "bits-ui",
    "@internationalized/date",
    "react",
    "react-dom/client",
    "storybook > @testing-library/dom",
    "@storybook/addon-a11y/preview",
    "@lapismd/mira > unified",
    "@lapismd/mira > rehype-highlight > lowlight",
    "@lapismd/mira > remark-frontmatter",
    "@lapismd/mira > remark-emoji",
    "@lapismd/mira > @adobe/remark-gridtables",
    "@lapismd/mira > mdast-util-from-markdown > micromark > debug",
    "@lapismd/mira > @adobe/mdast-util-gridtables",
  ],
  esbuildOptions: { target: "esnext" },
};
