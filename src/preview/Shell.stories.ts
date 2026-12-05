import type { Meta, StoryObj } from "@storybook/svelte-vite";
import type { App } from "@lapis-notes/api";
import { expect, userEvent, waitFor, within } from "storybook/test";
import ContactsShellDemo from "./shell/ContactsShellDemo.svelte";

// The real Lapis workspace shell with the Contacts plugin enabled as a
// first-party external plugin: Explorer, tabs, the registered view and the
// vault-backed store, over an in-memory vault of the fictional review files.
const meta = {
  title: "Plugins/Contacts/Shell",
  component: ContactsShellDemo,
  tags: ["visual-pending", "test"],
  parameters: {
    layout: "fullscreen",
    // Full-shell rows compose nested controls and CodeMirror owns its gutter.
    a11y: {
      test: "error",
      config: {
        rules: [
          { id: "nested-interactive", enabled: false },
          { id: "aria-hidden-focus", enabled: false },
        ],
      },
    },
  },
} satisfies Meta<typeof ContactsShellDemo>;
export default meta;
type Story = StoryObj<typeof meta>;

function storyApp(canvasElement: HTMLElement): App {
  const root = canvasElement.querySelector<HTMLElement & { __lapisApp?: App }>(
    '[data-testid="contacts-shell-demo"]',
  );
  if (!root?.__lapisApp) throw Error("The Contacts story has no Lapis app.");
  return root.__lapisApp;
}

async function ready(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await waitFor(
    () =>
      expect(canvas.getByTestId("contacts-shell-demo")).toHaveAttribute(
        "data-status",
        "ready",
      ),
    { timeout: 20_000 },
  );
  await canvas.findByRole(
    "heading",
    { name: "All contacts" },
    { timeout: 20_000 },
  );
  return canvas;
}

export const Directory: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const app = storyApp(canvasElement);
    await expect(app.plugins.plugins.has("contacts")).toBe(true);
    await expect(
      canvasElement.querySelectorAll("[data-contact-path]"),
    ).toHaveLength(8);
    // The Explorer lists the same vault the directory reads from.
    await waitFor(() =>
      expect(canvas.getAllByText(/amara-okafor/).length).toBeGreaterThan(0),
    );
  },
};

export const OpenProfile: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: /^Open Amara Okafor/ }),
    );
    await expect(
      await canvas.findByRole("heading", { name: "Amara Okafor" }),
    ).toBeVisible();
    await expect(canvas.getAllByText("3 days overdue").length).toBeGreaterThan(
      0,
    );
  },
};

export const SavesToTheVault: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const app = storyApp(canvasElement);
    const path = "contacts/amara-okafor.md";
    await userEvent.click(
      canvas.getByRole("button", { name: /^Open Amara Okafor/ }),
    );
    const star = await canvas.findByRole("button", { name: "Favourite" });
    const before = star.getAttribute("aria-pressed");
    await userEvent.click(star);
    await waitFor(async () => {
      const text = await app.vault.read(app.vault.getFileByPath(path)!);
      expect(/^favourite: true$/m.test(text)).toBe(before !== "true");
    });
    // Untouched frontmatter and the notes body survive the write.
    const text = await app.vault.read(app.vault.getFileByPath(path)!);
    await expect(text).toContain("Fieldwork Studio");
    await expect(text).toContain("Send the revised research outline");
  },
};

export const ExternalEdit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const app = storyApp(canvasElement);
    await app.vault.create(
      "contacts/grace-hopper.md",
      "---\nname: Grace Hopper\nresourceName: contacts/grace-1\n---\nCompiler pioneer.\n",
    );
    await expect(
      await canvas.findByRole("button", { name: /^Open Grace Hopper/ }),
    ).toBeVisible();
    await app.vault.delete(
      app.vault.getFileByPath("contacts/grace-hopper.md")!,
    );
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: /^Open Grace Hopper/ })).toBe(
        null,
      ),
    );
  },
};

export const DisableAndReenable: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    const app = storyApp(canvasElement);
    const plugin = app.plugins.plugins.get("contacts")!;
    const registered = () =>
      Object.keys(app.commands.commands).filter((id) =>
        id.startsWith("contacts:"),
      );
    await expect(registered()).toEqual(["contacts:open"]);
    await plugin.disable();
    await expect(registered()).toEqual([]);
    await plugin.enable();
    await expect(registered()).toEqual(["contacts:open"]);
  },
};

export const Mobile: Story = {
  args: { displayMode: "mobile" },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await expect(
      canvas.getAllByRole("button", { name: /^Open / }).length,
    ).toBeGreaterThan(0);
  },
};
