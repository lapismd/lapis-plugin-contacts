import type { Preview } from "@storybook/svelte-vite";
import { withThemeByClassName } from "@storybook/addon-themes";
import "@fontsource-variable/dm-sans";
import "./review.css";
import "@lapismd/design-core/storybook.css";
import "@lapismd/design-core/themes/lapis.css";
document.documentElement.dataset.uiTheme = "lapis";
const preview: Preview = {
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
  decorators: [
    withThemeByClassName({
      themes: { Light: "light", Dark: "dark" },
      defaultTheme: "Light",
    }),
  ],
};
export default preview;
