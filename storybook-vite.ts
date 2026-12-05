// Compile Svelte sources with the app's renderer and prebundle the CommonJS
// dependencies used by Mira's Markdown pipeline before the browser starts.
export const browserDependencies = {
  noDiscovery: true,
  exclude: ["@lapismd/design-core", "@lapismd/mira"],
  include: [
    "aria-query",
    "bits-ui",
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
