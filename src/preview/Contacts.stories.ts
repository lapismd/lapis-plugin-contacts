import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within, waitFor } from "storybook/test";
import Review from "./Review.svelte";
const meta = {
  title: "Plugins/Contacts/App Shell",
  component: Review,
  tags: ["visual-pending", "test"],
} satisfies Meta<Review>;
export default meta;
type Story = StoryObj<typeof meta>;
const initialPath = "contacts/amara-okafor.md";
export const Directory: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getByRole("heading", { name: "All contacts" }),
    ).toBeVisible();
    await expect(c.getAllByRole("button", { name: /^Open / })).toHaveLength(8);
  },
};
export const Profile: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getByRole("heading", { name: "Amara Okafor" }),
    ).toBeVisible();
    await expect(c.getAllByText("3 days overdue").length).toBeGreaterThan(0);
    const header = c
      .getByRole("button", { name: "Close profile" })
      .closest("header")!;
    await expect(within(header).getByText("Amara Okafor")).toBeVisible();
    const profile = canvasElement.querySelector<HTMLElement>(".profile")!;
    const avatar = profile.querySelector(".avatar")!.getBoundingClientRect();
    const name = within(profile)
      .getByRole("heading", { name: "Amara Okafor" })
      .getBoundingClientRect();
    const subtitle = profile
      .querySelector(".subtitle")!
      .getBoundingClientRect();
    const tag = within(profile)
      .getByText("Work", { selector: ".tags span" })
      .getBoundingClientRect();
    await expect(name.left).toBeGreaterThan(avatar.right);
    await expect(subtitle.left).toBe(name.left);
    await expect(subtitle.top).toBeGreaterThanOrEqual(name.bottom);
    await expect(name.top).toBeLessThan(avatar.bottom);
    await expect(tag.top).toBeGreaterThanOrEqual(
      Math.max(avatar.bottom, subtitle.bottom),
    );
    const column = profile.closest('[data-ui-part="column"]')!;
    const scroll = column.querySelector(
      '[data-ui-part="column-body"] > [data-ui-part="scroll-area"]',
    )!;
    const notes = await within(profile).findByText(
      /Send the revised research outline/,
    );
    const reader = notes.closest(".mira-markdown-preview")!;
    await expect({
      scrollbarAtEdge:
        column.getBoundingClientRect().right -
          scroll.getBoundingClientRect().right <=
        3,
      notesBackground: getComputedStyle(reader).backgroundColor,
    }).toEqual({ scrollbarAtEdge: true, notesBackground: "rgba(0, 0, 0, 0)" });
  },
};
export const DirectoryNavigation: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const search = c.getByRole("textbox", { name: "Search contacts" });
    await userEvent.type(search, "unmatched");
    await expect(
      c.getByRole("heading", { name: "No matching contacts" }),
    ).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Clear search" }));
    await userEvent.click(c.getByRole("button", { name: /^I owe a reply/ }));
    const row = c.getByRole("button", { name: /^Open Amara Okafor/ });
    row.focus();
    await userEvent.keyboard("{Enter}");
    const close = c.getByRole("button", { name: "Close profile" });
    await waitFor(() => expect(close).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(row).toHaveFocus());
    await expect(
      c.getByRole("heading", { name: "I owe a reply" }),
    ).toBeVisible();
  },
};
export const DailyWorkflow: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Log contact" }));
    let dialog = within(c.getByRole("dialog"));
    await userEvent.type(
      dialog.getByLabelText("Note"),
      "Reviewed the draft together",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await expect(c.getByText("Reviewed the draft together")).toBeVisible();
    await userEvent.click(
      c.getAllByRole("button", { name: "Add follow-up" })[0],
    );
    dialog = within(c.getByRole("dialog"));
    await userEvent.type(dialog.getByLabelText("Topic"), "Send handover");
    await expect(dialog.getByLabelText("Due date")).toHaveValue("2026-12-12");
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await userEvent.click(
      c.getByRole("button", { name: "Resolve Send handover" }),
    );
    await expect(c.queryByText("Send handover")).toBeNull();
    await expect(c.getByText("Roadmap feedback")).toBeVisible();
  },
};
export const NewDirectory: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Settings" }));
    let dialog = within(c.getByRole("dialog"));
    const folder = dialog.getByLabelText("Contacts folder");
    await userEvent.clear(folder);
    await userEvent.type(folder, "/people");
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await expect(
      c.getByRole("heading", { name: "No contacts here" }),
    ).toBeVisible();
    const directoryHeader = canvasElement.querySelector<HTMLElement>(
      '[data-column-id="directory"] [data-ui-part="column-header"]',
    )!;
    await expect(
      within(directoryHeader).getByRole("heading", { name: "All contacts" }),
    ).toBeVisible();
    await expect(within(directoryHeader).getByText("0 people")).toBeVisible();
    const toolbar = canvasElement.querySelector<HTMLElement>(
      '[data-ui-part="toolbar"]',
    )!;
    const create = within(toolbar).getByRole("button", { name: "New contact" });
    await userEvent.click(create);
    dialog = within(c.getByRole("dialog"));
    await userEvent.type(
      dialog.getByLabelText("Name", { exact: true }),
      "Nia Gray",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await expect(c.getByRole("heading", { name: "Nia Gray" })).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details", exact: true }),
    );
    dialog = within(c.getByRole("dialog"));
    await userEvent.type(dialog.getByLabelText("Organisation"), "Atlas");
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await expect(c.getByText("Atlas", { selector: "dd" })).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: "Favourite", exact: true }),
    );
    await expect(
      c.getByRole("button", { name: "Favourite", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  },
};
export const NarrowProfile: Story = {
  args: { initialPath, compact: true },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.getByRole("heading", { name: "Amara Okafor" }),
    ).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: "Open activity sidebar" }),
    );
    await expect(c.getByRole("button", { name: "Log contact" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(canvasElement.querySelector("[data-shell-root]")).toHaveAttribute(
        "data-mobile-stage",
        "main",
      ),
    );
  },
};

export const AttachedActivity: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const main = canvasElement.querySelector('[data-ui-part="main"]')!;
    const rail = c.getByRole("complementary", { name: "Activity sidebar" });
    await waitFor(() => expect(rail).toHaveAttribute("data-joined-start"));
    await expect(main).toHaveAttribute("data-joined-end");
    const heading = rail.querySelector('[data-ui-part="sidebar-header"]')!;
    const toolbar = main.querySelector('[data-ui-part="toolbar"]')!;
    await expect(
      Math.abs(
        heading.getBoundingClientRect().bottom -
          toolbar.getBoundingClientRect().bottom,
      ),
    ).toBeLessThan(2);
    await expect(rail.getBoundingClientRect().height).toBeGreaterThan(
      main.getBoundingClientRect().height - 2,
    );
    await expect(rail).toHaveAttribute("data-state", "expanded");
    await expect(
      within(rail).getByRole("button", { name: "Log contact" }),
    ).toBeVisible();
    const toggle = c.getByRole("button", { name: "Hide activity sidebar" });
    const originalWidth = main.getBoundingClientRect().width;
    await userEvent.click(toggle);
    await waitFor(() => expect(rail).not.toBeVisible());
    await expect(main.getBoundingClientRect().width).toBeGreaterThan(
      originalWidth + 100,
    );
    await expect(toggle).toHaveAccessibleName("Show activity sidebar");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(
      c.getByRole("heading", { name: "Amara Okafor" }),
    ).toBeVisible();
    toggle.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(rail).toBeVisible());
    await expect(rail).toHaveAttribute("data-joined-start");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  },
};

export const CompactNavigation: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const portal = within(canvasElement.ownerDocument.body);
    const nav = c.getByRole("complementary", { name: "Contact navigation" });
    await userEvent.click(
      c.getByRole("button", { name: "Collapse navigation sidebar" }),
    );
    const trigger = within(nav).getByRole("button", {
      name: "Groups",
      exact: true,
    });
    await expect(trigger.getBoundingClientRect().width).toBeGreaterThanOrEqual(
      32,
    );
    await userEvent.click(trigger);
    const dialog = within(
      await portal.findByRole("dialog", { name: "Choose a group" }),
    );
    const input = dialog.getByRole("combobox");
    await userEvent.type(input, "rIe");
    await expect(dialog.getByRole("option", { name: /Friends/ })).toBeVisible();
    await expect(dialog.queryByRole("option", { name: /Work/ })).toBeNull();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() =>
      expect(c.getByRole("heading", { name: "Friends" })).toBeVisible(),
    );
    await userEvent.click(trigger);
    const reopened = within(
      await portal.findByRole("dialog", { name: "Choose a group" }),
    );
    await expect(reopened.getByRole("combobox")).toHaveValue("");
    await userEvent.type(reopened.getByRole("combobox"), "xxxx");
    await expect(reopened.getByText("No matching groups")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

// CodeMirror handles paste through its real clipboard event path. Synthetic
// userEvent typing cannot edit rich contenteditable documents reliably.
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

export const ContactAuthoring: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details", exact: true }),
    );
    const d = within(c.getByRole("dialog"));
    const groups = d.getByRole("combobox", { name: "Groups" });
    await userEvent.type(groups, "Fri");
    await userEvent.click(await d.findByRole("option", { name: "Friends" }));
    await userEvent.type(groups, "Book club{Enter}");
    const notes = await d.findByRole("textbox", { name: "Markdown notes" });
    pasteDocument(notes, "**Review notes**");
    await userEvent.click(d.getByRole("button", { name: "Save" }));
    await expect(
      c.getByText("Book club", { selector: ".tags span" }),
    ).toBeVisible();
    await expect(
      await c.findByText("Review notes", { selector: "strong" }),
    ).toBeVisible();
    await userEvent.click(c.getByRole("button", { name: "Edit Markdown" }));
    const raw = within(c.getByRole("region", { name: "Raw contact Markdown" }));
    const editor = await raw.findByRole("textbox");
    await expect(editor.textContent).toContain("name: Amara Okafor");
    await expect(editor.textContent).toContain("Book club");
    pasteDocument(
      editor,
      "---\nname: Amara Okafor\ngroups: [Friends, Book club]\n---\nNew paragraph",
    );
    await userEvent.click(
      await c.findByRole("button", { name: "Save Markdown and preview" }),
    );
    await expect(
      await c.findByText(/New paragraph/, { selector: ".notes p" }),
    ).toBeVisible();
  },
};
export const DirectoryScrollbar: Story = {
  play: async ({ canvasElement }) => {
    const directory = canvasElement.querySelector(
      '[data-column-id="directory"][data-ui-part="column"]',
    )!;
    const scroll = directory.querySelector(
      '[data-ui-part="column-body"] > [data-ui-component="scroll-area"]',
    )!;
    await expect(
      directory.getBoundingClientRect().right -
        scroll.getBoundingClientRect().right,
    ).toBeLessThanOrEqual(3);
  },
};

export const EditContact: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details", exact: true }),
    );
    const d = within(c.getByRole("dialog"));
    await waitFor(() =>
      expect(d.getByRole("combobox", { name: "Groups" })).toBeVisible(),
    );
    const nameField = d.getByRole("textbox", { name: "Name", exact: true });
    const groupsLabel = d.getByText("Groups", { selector: "label" });
    await expect(
      Math.abs(
        groupsLabel.getBoundingClientRect().left -
          nameField.getBoundingClientRect().left,
      ),
    ).toBeLessThan(1);
    const groupBox = canvasElement
      .querySelector(".groups-control")!
      .getBoundingClientRect();
    await expect(groupBox.left).toBe(nameField.getBoundingClientRect().left);
    await expect(groupBox.right).toBe(nameField.getBoundingClientRect().right);
    const composer = d.getByRole("group", { name: "Notes composer" });
    const body = composer.querySelector(
      '[data-ui-component="ai-chat-composer"] > [data-ui-part="body"]',
    )!;
    await expect(getComputedStyle(body).backgroundColor).not.toBe(
      "rgba(0, 0, 0, 0)",
    );
    await expect(
      parseFloat(getComputedStyle(body).borderRadius),
    ).toBeGreaterThan(0);
    await expect(
      await d.findByRole("textbox", { name: "Markdown notes" }),
    ).toBeVisible();
  },
};
export const RawMarkdown: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const header = within(
      c.getByRole("button", { name: "Close profile" }).closest("header")!,
    );
    for (const label of [
      "Favourite",
      "Edit contact details",
      "Edit Markdown",
      "Close profile",
    ]) {
      const button = header.getByRole("button", { name: label, exact: true });
      await expect(button.textContent?.trim()).toBe("");
      await expect(button).toHaveAttribute("title", label);
    }
    const toggle = header.getByRole("button", { name: "Edit Markdown" });
    await expect(toggle.querySelector("svg.lucide-pencil")).toBeInTheDocument();
    await userEvent.click(toggle);
    const preview = header.getByRole("button", { name: "Preview contact" });
    await expect(
      preview.querySelector("svg.lucide-book-open"),
    ).toBeInTheDocument();
    preview.focus();
    await userEvent.keyboard("{Enter}");
    await expect(
      c.getByRole("heading", { name: "Amara Okafor" }),
    ).toBeVisible();
    await userEvent.click(
      header.getByRole("button", { name: "Edit Markdown" }),
    );
    await expect(
      await within(
        c.getByRole("region", { name: "Raw contact Markdown" }),
      ).findByRole("textbox"),
    ).toBeVisible();
  },
};
