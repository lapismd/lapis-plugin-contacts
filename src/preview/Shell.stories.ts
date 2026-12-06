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

const COMMANDS = [
  "contacts:google-conflicts",
  "contacts:google-link",
  "contacts:google-link-write",
  "contacts:google-sync",
  "contacts:google-unlink",
  "contacts:open",
];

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

// CodeMirror handles paste through its real clipboard event path.
function pasteDocument(editor: HTMLElement, text: string) {
  editor.focus();
  const mac = /Mac/.test(navigator.platform);
  editor.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "a",
      code: "KeyA",
      ctrlKey: !mac,
      metaKey: mac,
      bubbles: true,
      cancelable: true,
    }),
  );
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", text);
  editor.dispatchEvent(
    new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    }),
  );
}

async function openMarkdownSource(canvas: ReturnType<typeof within>) {
  await userEvent.click(
    await canvas.findByRole("button", { name: "Edit contact details" }),
  );
  await userEvent.click(canvas.getByRole("button", { name: "Edit Markdown" }));
  await userEvent.click(
    canvas.getByRole("button", { name: "Use Markdown source" }),
  );
  return within(canvas.getByRole("region", { name: "Contact Markdown editor" }))
    .findByRole(
      "textbox",
      { name: "Markdown source editor" },
      { timeout: 20_000 },
    )
    .then(async (editor) => {
      // The source loads asynchronously; paste only once the document is in.
      const { EditorView } = await import("@codemirror/view");
      await waitFor(() =>
        expect(EditorView.findFromDOM(editor)!.state.doc.toString()).toContain(
          "name:",
        ),
      );
      return editor;
    });
}

export const EditsMarkdownInTheVault: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const app = storyApp(canvasElement);
    const path = "contacts/amara-okafor.md";
    const read = async () => app.vault.read(app.vault.getFileByPath(path)!);
    await userEvent.click(
      canvas.getByRole("button", { name: /^Open Amara Okafor/ }),
    );
    const original = await read();

    // Saving rewrites the selected file and refreshes the profile in place.
    const resourceName = /^resourceName: (.+)$/m.exec(original)![1];
    const editor = await openMarkdownSource(canvas);
    pasteDocument(
      editor,
      `---\nname: Amara Okafor\nresourceName: ${resourceName}\n---\nSaved through the shell.`,
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Save Markdown and preview" }),
    );
    await waitFor(
      async () => expect(await read()).toContain("Saved through the shell."),
      { timeout: 10_000 },
    );
    await expect(
      await canvas.findByText(/Saved through the shell/, {
        selector: ".notes p",
      }),
    ).toBeVisible();
    await expect(app.vault.getFileByPath(path)).not.toBeNull();
    const saved = await read();
    await expect(saved).not.toBe(original);

    // Cancelling an edit leaves the saved file untouched.
    const again = await openMarkdownSource(canvas);
    pasteDocument(again, "---\nname: Amara Okafor\n---\nDiscarded draft.");
    await userEvent.click(
      await canvas.findByRole("button", { name: "Discard Markdown changes" }),
    );
    await expect(await read()).toBe(saved);
  },
};

export const DisableAndReenable: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    const app = storyApp(canvasElement);
    const plugin = app.plugins.plugins.get("contacts")!;
    const registered = () =>
      Object.keys(app.commands.commands)
        .filter((id) => id.startsWith("contacts:"))
        .sort();
    await expect(registered()).toEqual(COMMANDS);
    await plugin.disable();
    await expect(registered()).toEqual([]);
    await plugin.enable();
    await expect(registered()).toEqual(COMMANDS);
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
