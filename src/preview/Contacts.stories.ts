import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, fn, userEvent, within, waitFor } from "storybook/test";
import Review from "./Review.svelte";
const meta = {
  title: "Plugins/Contacts/App Shell",
  component: Review,
  tags: ["visual-pending", "test"],
  args: { revealPath: fn() },
} satisfies Meta<Review>;
export default meta;
type Story = StoryObj<typeof meta>;
const initialPath = "contacts/amara-okafor.md";
export const Directory: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const title = c.getByRole("heading", { name: "All contacts" });
    await expect(title).toBeVisible();
    const header = title.closest("header")!;
    const bounds = header.getBoundingClientRect();
    const count = within(header).getByText("8 people").getBoundingClientRect();
    const filter = within(header)
      .getByRole("button", { name: "Filter and sort contacts" })
      .getBoundingClientRect();
    // Name on the left; count on the right, just before the filter button.
    await expect(count.left).toBeGreaterThan(bounds.left + bounds.width / 2);
    await expect(count.right).toBeLessThanOrEqual(filter.left);
    await expect(filter.left - count.right).toBeLessThan(16);
    const headerCenter = bounds.top + bounds.height / 2;
    await expect(
      Math.abs(count.top + count.height / 2 - headerCenter),
    ).toBeLessThan(1);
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
    const notesSection = reader.closest("section")!;
    const heading = within(notesSection).getByRole("heading", {
      name: "Notes",
    });
    const content = notes.getBoundingClientRect();
    const surface = reader.getBoundingClientRect();
    await expect(
      Math.abs(content.left - heading.getBoundingClientRect().left),
    ).toBeLessThan(1);
    await expect(Math.abs(content.right - surface.right)).toBeLessThan(1);
    await expect(Math.abs(surface.bottom - content.bottom)).toBeLessThan(1);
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
    await expect(
      c.queryByRole("button", { name: "Clear contact search" }),
    ).toBeNull();
    await userEvent.click(c.getByRole("button", { name: /^I owe a reply/ }));
    await userEvent.type(search, "Amara");
    await expect(getComputedStyle(search).outlineStyle).toBe("none");
    await userEvent.click(
      c.getByRole("button", { name: "Clear contact search" }),
    );
    await expect(search).toHaveValue("");
    await expect(search).toHaveFocus();
    await expect(
      c.getByRole("heading", { name: "I owe a reply" }),
    ).toBeVisible();
    await expect(
      c.queryByRole("button", { name: "Clear contact search" }),
    ).toBeNull();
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
/** Empty form sections start collapsed; expand one before using it. */
async function openSection(form: ReturnType<typeof within>, title: string) {
  const expand = form.queryByRole("button", { name: `Expand ${title}` });
  if (expand) await userEvent.click(expand);
}
function inlineForm(canvas: HTMLElement, name: string) {
  const profile = canvas.querySelector<HTMLElement>(
    '[data-column-id="profile"]',
  )!;
  const body = within(profile).getByRole("form", { name });
  return within(body);
}
export const DailyWorkflow: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "Log contact" }));
    let form = inlineForm(canvasElement, "Log contact");
    await userEvent.type(
      form.getByLabelText("Note"),
      "Reviewed the draft together",
    );
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    await expect(c.getByText("Reviewed the draft together")).toBeVisible();
    await userEvent.click(
      c.getAllByRole("button", { name: "Add follow-up" })[0],
    );
    form = inlineForm(canvasElement, "Add follow-up");
    await userEvent.type(form.getByLabelText("Topic"), "Send handover");
    await expect(
      form.getByRole("button", { name: /^Due date:/ }),
    ).toHaveTextContent(
      new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
        new Date(2026, 11, 12),
      ),
    );
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    await userEvent.click(
      c.getByRole("button", { name: "Resolve Send handover" }),
    );
    await expect(c.queryByText("Send handover")).toBeNull();
    await expect(c.getByText("Roadmap feedback")).toBeVisible();
  },
};
export const NewDirectory: Story = {
  // The folder comes from plugin settings; the view has no settings form.
  args: { folder: "/people" },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(
      c.queryByRole("button", { name: "Settings" }),
    ).not.toBeInTheDocument();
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
    let form = inlineForm(canvasElement, "New contact");
    await userEvent.type(
      form.getByLabelText("Name", { exact: true }),
      "Nia Gray",
    );
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    await expect(c.getByRole("heading", { name: "Nia Gray" })).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details", exact: true }),
    );
    form = inlineForm(canvasElement, "Edit contact");
    await openSection(form, "Organisations");
    await userEvent.click(
      form.getByRole("button", { name: "Add organisation" }),
    );
    await userEvent.type(form.getByLabelText("Organisation"), "Atlas");
    await userEvent.click(form.getByRole("button", { name: "Save" }));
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
    for (const icon of rail.querySelectorAll(".timeline .event-icon")) {
      const bounds = icon.getBoundingClientRect();
      await expect(bounds.width).toBe(bounds.height);
    }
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
    await waitFor(() => {
      expect(rail).toBeVisible();
      expect(rail).toHaveAttribute("data-joined-start");
      expect(main).toHaveAttribute("data-joined-end");
    });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  },
};

export const CompactNavigation: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const portal = within(canvasElement.ownerDocument.body);
    const nav = c.getByRole("complementary", { name: "Contact navigation" });
    const expandedWork = within(nav).getByRole("button", { name: /^Work/ });
    await userEvent.click(expandedWork);
    await expect(c.getByRole("heading", { name: "Work" })).toBeVisible();
    await expect(expandedWork).toHaveAttribute("aria-pressed", "true");
    await expect(
      within(nav).queryByRole("button", { name: /^Groups/ }),
    ).toBeNull();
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
    await userEvent.click(
      c.getByRole("button", { name: "Expand navigation sidebar" }),
    );
    await expect(
      within(nav).getByRole("button", { name: /^Friends/ }),
    ).toHaveAttribute("aria-pressed", "true");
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
    const d = inlineForm(canvasElement, "Edit contact");
    const groups = d.getByRole("combobox", { name: "Groups" });
    await userEvent.type(groups, "Fri");
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("option", {
        name: "Friends",
      }),
    );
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
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details" }),
    );
    await userEvent.click(c.getByRole("button", { name: "Edit Markdown" }));
    const raw = within(
      c.getByRole("region", { name: "Contact Markdown editor" }),
    );
    await userEvent.click(
      c.getByRole("button", { name: "Use Markdown source" }),
    );
    const editor = await raw.findByRole(
      "textbox",
      { name: "Markdown source editor" },
      { timeout: 15000 },
    );
    // CodeMirror renders only visible lines; read the whole document.
    const { EditorView } = await import("@codemirror/view");
    const doc = () => EditorView.findFromDOM(editor)!.state.doc.toString();
    await waitFor(() => expect(doc()).toContain("Book club"));
    await expect(doc()).toContain("name: Amara Okafor");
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
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details" }),
    );
    const savedNotes = await inlineForm(
      canvasElement,
      "Edit contact",
    ).findByRole("textbox", { name: "Markdown notes" });
    await expect(savedNotes).toHaveTextContent("New paragraph");
    await userEvent.click(
      inlineForm(canvasElement, "Edit contact").getByRole("button", {
        name: "Cancel",
      }),
    );
  },
};
export const FollowUp: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const activity = within(
      c.getByRole("complementary", { name: "Activity sidebar" }),
    );
    await userEvent.click(
      activity.getByRole("button", { name: "Add follow-up" }),
    );
    const replies = within(
      c.getByRole("heading", { name: /Pending replies/ }).closest("section")!,
    );
    let form = within(replies.getByRole("form", { name: "Add follow-up" }));
    await expect(
      c.getByRole("heading", { name: "Amara Okafor" }),
    ).toBeVisible();
    const expand = replies.getByRole("button", { name: "Add follow-up" });
    await expect(expand).toHaveAttribute("aria-expanded", "true");
    await expect(form.getByRole("textbox", { name: "Topic" })).toHaveFocus();
    await userEvent.type(
      form.getByRole("textbox", { name: "Topic" }),
      "Discard this follow-up",
    );
    await userEvent.click(form.getByRole("button", { name: "Cancel" }));
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expect(
      activity.getByRole("button", { name: "Add follow-up" }),
    ).toHaveFocus();
    await userEvent.click(expand);
    form = within(replies.getByRole("form", { name: "Add follow-up" }));
    await expect(form.getByRole("textbox", { name: "Topic" })).toHaveValue("");
    await expect(c.queryByRole("dialog")).toBeNull();
    const direction = within(form.getByRole("group", { name: "Direction" }));
    const mine = direction.getByRole("button", { name: "I owe a reply" });
    const theirs = direction.getByRole("button", { name: "Waiting on them" });
    await expect(mine).toHaveAttribute("aria-pressed", "true");
    theirs.focus();
    await userEvent.keyboard("{Enter}");
    await expect(theirs).toHaveAttribute("aria-pressed", "true");
    await expect(mine).toHaveAttribute("aria-pressed", "false");
    const due = form.getByRole("button", { name: /^Due date:/ });
    await userEvent.click(due);
    // design-core's DatePicker: natural-language search above a calendar.
    const search = await within(canvasElement.ownerDocument.body).findByRole(
      "textbox",
      { name: "When" },
    );
    const picker = search.closest<HTMLElement>(".ui-date-picker__content")!;
    await waitFor(() => expect(within(picker).getByRole("grid")).toBeVisible());
    // Pick the review date from the grid: the picker's Today uses the real clock.
    await userEvent.click(
      picker.querySelector<HTMLElement>(
        '[data-calendar-day][data-value="2026-12-05"]',
      )!,
    );
    await expect(due).toHaveTextContent(
      new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
        new Date(2026, 11, 5),
      ),
    );
    await userEvent.type(
      form.getByRole("textbox", { name: "Topic" }),
      "Confirm delivery",
    );
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    const reply = within(
      replies.getByText("Confirm delivery").closest(".reply")!,
    );
    await expect(reply.getByText("Due today")).toBeVisible();
    await expect(reply.getByText("Waiting on them")).toBeVisible();
    await expect(expand).toHaveFocus();
    await userEvent.click(expand);
    await expect(
      within(replies.getByRole("form")).getByRole("button", {
        name: "I owe a reply",
      }),
    ).toHaveAttribute("aria-pressed", "true");
  },
};

export const EditFollowUp: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const replies = within(
      c.getByRole("heading", { name: /Pending replies/ }).closest("section")!,
    );
    // Like a task line: the topic opens an inline editor.
    await userEvent.click(
      replies.getByRole("button", { name: "Roadmap feedback" }),
    );
    const topic = replies.getByRole("textbox", { name: "Follow-up topic" });
    await expect(topic).toHaveFocus();
    await userEvent.clear(topic);
    await userEvent.type(topic, "Roadmap sign-off");
    await userEvent.click(
      replies.getByRole("button", { name: "Waiting on them" }),
    );
    await userEvent.click(replies.getByRole("button", { name: /^Due date:/ }));
    const search = await within(canvasElement.ownerDocument.body).findByRole(
      "textbox",
      { name: "When" },
    );
    await userEvent.click(
      search
        .closest(".ui-date-picker__content")!
        .querySelector<HTMLElement>(
          '[data-calendar-day][data-value="2026-12-09"]',
        )!,
    );
    await userEvent.click(replies.getByRole("button", { name: "Done" }));
    // The save is awaited, so let the row re-render before reading it.
    await waitFor(() =>
      expect(
        within(
          replies.getByText("Roadmap sign-off").closest(".reply")!,
        ).queryByText("Waiting on them"),
      ).toBeTruthy(),
    );
    const row = within(
      replies.getByText("Roadmap sign-off").closest(".reply")!,
    );
    await expect(row.getByText("Due in 4 days")).toBeVisible();
    await expect(
      row.getByRole("button", { name: "Roadmap sign-off" }),
    ).toHaveFocus();
    // Escape abandons a topic edit; an empty topic is never saved.
    await userEvent.click(
      row.getByRole("button", { name: "Roadmap sign-off" }),
    );
    await userEvent.clear(
      replies.getByRole("textbox", { name: "Follow-up topic" }),
    );
    await userEvent.keyboard("{Escape}");
    await expect(
      replies.getByRole("button", { name: "Roadmap sign-off" }),
    ).toBeVisible();
  },
};

export const CompletedAndDeletedFollowUps: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const replies = within(
      c.getByRole("heading", { name: /Pending replies/ }).closest("section")!,
    );
    await userEvent.click(
      replies.getByRole("button", { name: "Resolve Roadmap feedback" }),
    );
    await expect(replies.queryByText("Roadmap feedback")).toBeNull();
    // The header toggle shows resolved follow-ups with a ticked checkbox.
    const toggle = replies.getByRole("button", {
      name: "Show completed follow-ups 1",
    });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    const done = within(
      replies.getByRole("group", { name: "Completed follow-ups" }),
    );
    const reopen = done.getByRole("button", {
      name: "Reopen Roadmap feedback",
    });
    await expect(reopen).toHaveAttribute("aria-pressed", "true");
    await expect(done.getByText("Completed 2026-12-05")).toBeVisible();
    await userEvent.click(reopen);
    // With nothing completed, the toggle and the list both go away.
    await expect(
      replies.queryByRole("group", { name: "Completed follow-ups" }),
    ).toBeNull();
    await expect(
      replies.queryByRole("button", { name: /completed follow-ups/ }),
    ).toBeNull();
    await expect(
      replies.getByRole("button", { name: "Resolve Roadmap feedback" }),
    ).toBeVisible();
    // Like tasks, the row's trailing trigger reveals a delete action.
    await userEvent.click(
      replies.getByRole("button", {
        name: "Show delete action for Workshop availability",
      }),
    );
    await userEvent.click(
      replies.getByRole("button", {
        name: "Delete follow-up Workshop availability",
      }),
    );
    await expect(replies.queryByText("Workshop availability")).toBeNull();
    await expect(replies.getByText("1", { selector: ".count" })).toBeVisible();
  },
};

/** A mouse drag from one element's centre to another's, as pointer events. */
async function dragTo(from: HTMLElement, to: HTMLElement) {
  const point = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };
  const send = (type: string, x: number, y: number, target: EventTarget) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        clientX: x,
        clientY: y,
        button: 0,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
      }),
    );
  const start = point(from);
  const end = point(to);
  const view = from.ownerDocument.defaultView!;
  send("pointerdown", start.x, start.y, from);
  send("pointermove", start.x + 12, start.y + 4, view);
  send("pointermove", end.x, end.y, view);
  await waitFor(() => expect(to).toHaveAttribute("data-drop-active", "true"));
  send("pointerup", end.x, end.y, view);
}

export const DragContactsToGroups: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    // One user-event instance, so a held Shift or Control reaches the click.
    const user = userEvent.setup();
    const row = (name: string) =>
      c.getByRole("button", { name: new RegExp(`^Open ${name}`) });
    const friends = c.getByRole("button", { name: /^Friends/ });
    await expect(friends).toHaveTextContent("3");
    // Rows show their groups as chips and favourites as a trailing star.
    // TagList keeps inert measuring copies, so check the list as a whole.
    const amaraGroups = c.getByRole("list", {
      name: "Groups for Amara Okafor",
    });
    await expect(amaraGroups).toBeVisible();
    await expect(amaraGroups).toHaveTextContent("Work");
    await expect(
      within(row("Amara Okafor")).getByRole("img", { name: "Favourite" }),
    ).toBeVisible();
    await expect(
      within(row("Theo Ellis")).queryByRole("img", { name: "Favourite" }),
    ).toBeNull();
    // Click, then Shift-click selects the range, like task rows.
    await user.click(row("Ben Wallace"));
    await user.keyboard("{Shift>}");
    await user.click(row("David Moreno"));
    await user.keyboard("{/Shift}");
    for (const name of ["Ben Wallace", "Clara Huang", "David Moreno"])
      await expect(row(name)).toHaveAttribute("aria-pressed", "true");
    await expect(c.getByText(/^3 selected · 8 people$/)).toBeVisible();
    // Dragging one selected row carries all three onto the group.
    await dragTo(row("Clara Huang"), friends);
    await waitFor(() => expect(friends).toHaveTextContent("4"));
    await expect(
      c.getByText(
        "Added 1 of 3 contacts to Friends; the rest were already there",
      ),
    ).toHaveAttribute("role", "status");
    // Cmd/Ctrl-click toggles a row out; Escape clears the multi-selection.
    await user.keyboard("{Control>}");
    await user.click(row("Clara Huang"));
    await user.keyboard("{/Control}");
    await expect(row("Clara Huang")).toHaveAttribute("aria-pressed", "false");
    await user.keyboard("{Escape}");
    await expect(c.queryByText(/selected ·/)).toBeNull();
    // An unselected row drags alone, here onto Favourites.
    const favourites = c.getByRole("button", { name: /^Favourites/ });
    await dragTo(row("Theo Ellis"), favourites);
    await waitFor(() => expect(favourites).toHaveTextContent("4"));
    await expect(
      within(row("Theo Ellis")).getByRole("img", { name: "Favourite" }),
    ).toBeVisible();
    await expect(c.getByText("Added Theo Ellis to Favourites")).toHaveAttribute(
      "role",
      "status",
    );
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
    const d = inlineForm(canvasElement, "Edit contact");
    await waitFor(() =>
      expect(d.getByRole("combobox", { name: "Groups" })).toBeVisible(),
    );
    const nameField = d.getByRole("textbox", { name: "Name", exact: true });
    const column = nameField.closest('[data-column-id="profile"]')!;
    const footer = d.getByRole("button", { name: "Save" }).closest("footer")!;
    const viewport = nameField.closest<HTMLElement>(
      '[data-ui-part="scroll-area-viewport"]',
    )!;
    const footerTop = footer.getBoundingClientRect().top;
    await expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      column.getBoundingClientRect().bottom,
    );
    viewport.scrollTop = viewport.scrollHeight;
    await expect(viewport.scrollTop).toBeGreaterThan(0);
    await expect(footer.getBoundingClientRect().top).toBe(footerTop);
    viewport.scrollTop = 0;
    await userEvent.type(nameField, " draft");
    await userEvent.click(
      c.getByRole("button", { name: "Preview saved contact" }),
    );
    await expect(
      c.getByRole("heading", { name: "Amara Okafor" }),
    ).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details" }),
    );
    await expect(nameField).toHaveValue("Amara Okafor draft");
    await userEvent.click(c.getByRole("button", { name: "Edit Markdown" }));
    await expect(
      await c.findByRole(
        "textbox",
        { name: "Live preview editor" },
        { timeout: 15000 },
      ),
    ).toBeVisible();
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details" }),
    );
    await expect(nameField).toHaveValue("Amara Okafor draft");
    const groupsLabel = d.getByText("Groups", { selector: "span" });
    await expect(
      Math.abs(
        groupsLabel.getBoundingClientRect().left -
          d.getByText("Tags", { selector: "span" }).getBoundingClientRect()
            .left,
      ),
    ).toBeLessThan(1);
    const groupBox = d
      .getByRole("combobox", { name: "Groups" })
      .closest(".chip-autocomplete")!
      .getBoundingClientRect();
    const tagBox = d
      .getByRole("combobox", { name: "Tags" })
      .closest(".chip-autocomplete")!
      .getBoundingClientRect();
    await expect(groupBox.left).toBeCloseTo(tagBox.left, 0);
    await expect(groupBox.right).toBeCloseTo(tagBox.right, 0);
    // Name parts start collapsed and nest under the name row.
    const nameToggle = d.getByRole("button", { name: "Expand name details" });
    await expect(d.getByLabelText("Given name")).not.toBeVisible();
    await userEvent.click(nameToggle);
    await expect(d.getByLabelText("Given name")).toBeVisible();
    await expect(
      d.getByLabelText("Given name").getBoundingClientRect().left,
    ).toBeGreaterThan(nameField.getBoundingClientRect().left - 1);
    const method = within(d.getByRole("group", { name: "Email 2" }));
    const fields = [
      method.getByRole("textbox", { name: "Email" }),
      method.getByRole("textbox", { name: "Label" }),
    ];
    const entry = fields[0].closest('[data-ui-component="entry-actions"]')!;
    const colorSample = new OffscreenCanvas(1, 1).getContext("2d")!;
    const alpha = (color: string) => {
      colorSample.clearRect(0, 0, 1, 1);
      colorSample.fillStyle = color;
      colorSample.fillRect(0, 0, 1, 1);
      return colorSample.getImageData(0, 0, 1, 1).data[3];
    };
    const positions = fields.map((field) =>
      field.getBoundingClientRect().toJSON(),
    );
    for (const field of fields) {
      await userEvent.click(field);
      const control = field.parentElement!;
      const highlight = getComputedStyle(control, "::before");
      await expect(highlight.content).not.toBe("none");
      await expect(alpha(highlight.backgroundColor)).toBeGreaterThan(0);
      await Promise.all(
        entry.getAnimations().map((animation) => animation.finished),
      );
      await expect(alpha(getComputedStyle(entry).backgroundColor)).toBe(0);
      await expect(parseFloat(highlight.left)).toBeLessThan(0);
      await expect(parseFloat(highlight.right)).toBeLessThan(0);
      const other = fields.find((input) => input !== field)!;
      await expect(
        getComputedStyle(other.parentElement!, "::before").content,
      ).toBe("none");
      await expect(
        fields.map((input) => input.getBoundingClientRect().toJSON()),
      ).toEqual(positions);
    }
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
    const notes = await d.findByRole("textbox", { name: "Markdown notes" });
    await userEvent.click(notes);
    await expect(getComputedStyle(notes).outlineStyle).toBe("none");
    await expect(
      d.getByRole("button", { name: "Add contact detail" }),
    ).toHaveAttribute("data-ui-component", "form-add-button");
  },
};

function markdownGutterLayout(scroller: Element) {
  const gutters = scroller.querySelector(":scope > .cm-gutters")!;
  const handles = gutters.querySelector(".mira-block-controls-gutter")!;
  const numbers = gutters.querySelector(".cm-lineNumbers")!;
  const folds = gutters.querySelector(".cm-foldGutter");
  return {
    handlesWidth: handles.getBoundingClientRect().width,
    numbersWidth: numbers.getBoundingClientRect().width,
    gap:
      numbers.getBoundingClientRect().left -
      handles.getBoundingClientRect().right,
    foldWidth: folds?.getBoundingClientRect().width ?? 0,
  };
}

export const RawMarkdown: Story = {
  args: { initialPath },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    const header = within(
      c.getByRole("button", { name: "Close profile" }).closest("header")!,
    );
    for (const label of [
      "Favourite",
      "Edit contact details",
      "Close profile",
    ]) {
      const button = header.getByRole("button", { name: label, exact: true });
      await expect(button.textContent?.trim()).toBe("");
      await expect(button).toHaveAttribute("title", label);
    }
    // Raw Markdown is only offered from the edit screen.
    await expect(
      header.queryByRole("button", { name: "Edit Markdown" }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      header.getByRole("button", { name: "Edit contact details" }),
    );
    const toggle = header.getByRole("button", { name: "Edit Markdown" });
    await expect(toggle.textContent?.trim()).toBe("");
    await expect(toggle).toHaveAttribute("title", "Edit Markdown");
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
      header.getByRole("button", { name: "Edit contact details" }),
    );
    await userEvent.click(
      header.getByRole("button", { name: "Edit Markdown" }),
    );
    const raw = () =>
      within(c.getByRole("region", { name: "Contact Markdown editor" }));
    const source = header.getByRole("button", { name: "Use Markdown source" });
    const live = await raw().findByRole(
      "textbox",
      { name: "Live preview editor" },
      { timeout: 15000 },
    );
    const path = within(raw().getByRole("navigation", { name: "File path" }));
    await expect(path.getByText("amara-okafor.md")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await userEvent.click(path.getByRole("button", { name: "contacts" }));
    await expect(args.revealPath).toHaveBeenCalledWith("contacts");
    const cm = live.closest(".cm-editor")!;
    const scroller = live.closest(".cm-scroller")!;
    await expect(cm).toHaveClass("markdown-live-preview-mode");
    await expect(getComputedStyle(scroller).padding).toBe("0px");
    const liveGutters = markdownGutterLayout(scroller);
    await userEvent.click(source);
    const editor = await raw().findByRole("textbox", {
      name: "Markdown source editor",
    });
    await expect(cm).toHaveClass("markdown-source-mode");
    await expect(getComputedStyle(scroller).padding).toBe("0px");
    await expect(getComputedStyle(cm).paddingBlockEnd).toBe("0px");
    for (const gutters of [liveGutters, markdownGutterLayout(scroller)]) {
      await expect(gutters.handlesWidth).toBeGreaterThan(0);
      await expect(gutters.numbersWidth).toBeGreaterThan(0);
      await expect({ gap: gutters.gap, foldWidth: gutters.foldWidth }).toEqual({
        gap: 0,
        foldWidth: 0,
      });
    }
    const { EditorView } = await import("@codemirror/view");
    const { setDiagnostics } = await import("@lapis-notes/api/editor");
    const view = EditorView.findFromDOM(editor)!;
    view.dispatch(
      setDiagnostics(view.state, [
        { from: 0, to: 3, severity: "warning", message: "Review frontmatter" },
      ]),
    );
    const marker = scroller.querySelector(
      ".cm-gutter-lint .cm-lint-marker-warning",
    );
    await expect(marker).toBeVisible();
    await expect(markdownGutterLayout(scroller).gap).toBeGreaterThan(0);
    view.dispatch(setDiagnostics(view.state, []));
    await expect(markdownGutterLayout(scroller).gap).toBe(0);
    const emailLine = within(editor)
      .getByText("emails", { exact: true })
      .closest<HTMLElement>(".cm-line")!;
    await userEvent.click(
      within(emailLine).getByRole("button", { name: "Collapse section" }),
    );
    await expect(editor).not.toHaveTextContent("amara.okafor@example.org");
    await userEvent.click(
      within(emailLine).getByRole("button", { name: "Expand section" }),
    );
    await expect(editor).toHaveTextContent("amara.okafor@example.org");
    await userEvent.click(editor);
    await expect(getComputedStyle(editor).outlineStyle).toBe("none");
    await expect(
      getComputedStyle(editor.closest(".cm-editor")!).outlineStyle,
    ).toBe("none");
    const draft = "---\nname: Unsaved preview\n---\nDraft notes";
    pasteDocument(editor, draft);
    await userEvent.click(
      header.getByRole("button", { name: "Use live preview" }),
    );
    await expect(cm).toHaveClass("markdown-live-preview-mode");
    await expect(live).toHaveTextContent("Draft notes");
    await userEvent.click(
      within(live).getByRole("button", { name: "Expand properties" }),
    );
    await userEvent.click(
      within(live).getByRole("button", { name: "Collapse properties" }),
    );
    await userEvent.click(source);
    editor.focus();
    const modifier = /Mac/.test(navigator.platform) ? "Meta" : "Control";
    await userEvent.keyboard(`{${modifier}>}z{/${modifier}}`);
    await expect(editor).toHaveTextContent("name: Amara Okafor");
    pasteDocument(editor, draft);
    await userEvent.click(c.getByRole("button", { name: "New contact" }));
    await userEvent.click(
      inlineForm(canvasElement, "New contact").getByRole("button", {
        name: "Cancel",
      }),
    );
    await expect(await raw().findByRole("textbox")).toHaveTextContent(
      "Draft notes",
    );
    await userEvent.click(
      c.getByRole("button", { name: "Discard Markdown changes" }),
    );
    await expect(
      c.getByRole("button", { name: "Edit contact details" }),
    ).toHaveFocus();
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details" }),
    );
    await userEvent.click(c.getByRole("button", { name: "Edit Markdown" }));
    await expect(
      await raw().findByRole(
        "textbox",
        { name: "Live preview editor" },
        { timeout: 15000 },
      ),
    ).toBeVisible();
  },
};

export const ContactMethods: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole("button", { name: "New contact" }));
    await expect(c.queryByRole("dialog")).toBeNull();
    const form = inlineForm(canvasElement, "New contact");
    const name = form.getByRole("textbox", { name: "Name" });
    await expect(name).toHaveFocus();
    await userEvent.type(name, "Ari Lane");
    const entries = [
      ["Email", "Work", "ari@example.org", "mailto:ari@example.org"],
      ["Email", "Home", "ari@example.net", "mailto:ari@example.net"],
      ["Phone", "Mobile", "+44 1632 960011", "tel:+441632960011"],
      ["Phone", "Office", "+44 1632 960012", "tel:+441632960012"],
      [
        "URL",
        "Portfolio",
        "https://example.org/ari",
        "https://example.org/ari",
      ],
      ["URL", "Studio", "https://example.net/ari", "https://example.net/ari"],
    ];
    await openSection(form, "Contact details");
    for (const [type, label, value] of entries) {
      await userEvent.click(
        form.getByRole("button", { name: "Add contact detail" }),
      );
      await userEvent.type(
        form.getByRole("textbox", { name: "Detail label (optional)" }),
        label,
      );
      await userEvent.click(
        form.getByRole("button", { name: type, exact: true }),
      );
      const input = form
        .getAllByRole("textbox", { name: type, exact: true })
        .at(-1)!;
      await expect(input).toHaveFocus();
      await userEvent.type(input, value);
    }
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    const details = c
      .getByRole("heading", { name: "Contact details" })
      .closest("section")!;
    for (const [, label, value, href] of entries) {
      const term = within(details).getByText(label, { selector: "dt" });
      await expect(
        within(term.parentElement!).getByRole("link", { name: value }),
      ).toHaveAttribute("href", href);
    }
    const edit = async () => {
      await userEvent.click(
        c.getByRole("button", { name: "Edit contact details" }),
      );
      return inlineForm(canvasElement, "Edit contact");
    };
    let draft = await edit();
    await userEvent.click(
      draft.getByRole("button", { name: "Remove Phone 1" }),
    );
    await userEvent.click(draft.getByRole("button", { name: "Cancel" }));
    await expect(
      c.getByRole("link", { name: "+44 1632 960011" }),
    ).toBeVisible();
    draft = await edit();
    await userEvent.click(
      draft.getByRole("button", { name: "Remove Phone 1" }),
    );
    const personal = within(draft.getByRole("group", { name: "Email 2" }));
    await userEvent.clear(personal.getByRole("textbox", { name: "Label" }));
    await userEvent.type(
      personal.getByRole("textbox", { name: "Label" }),
      "Personal",
    );
    await userEvent.click(personal.getByRole("button", { name: "Move up" }));
    await userEvent.click(draft.getByRole("button", { name: "Save" }));
    await expect(c.queryByRole("link", { name: "+44 1632 960011" })).toBeNull();
    await expect(c.getByText("Personal", { selector: "dt" })).toBeVisible();
    await expect(c.getAllByRole("link")[0]).toHaveTextContent(
      "ari@example.net",
    );
  },
};

export const ExtendedProfile: Story = {
  args: { initialPath },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(
      c.getByRole("button", { name: "Edit contact details" }),
    );
    const form = inlineForm(canvasElement, "Edit contact");
    const tags = form.getByRole("combobox", { name: "Tags" });
    await userEvent.type(tags, "research");
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole(
        "option",
        { name: "studio/research" },
        { timeout: 15000 },
      ),
    );
    await userEvent.click(
      form.getByRole("button", { name: "Collapse Contact details" }),
    );
    await expect(
      form.queryByRole("button", { name: "Add contact detail" }),
    ).toBeNull();
    await userEvent.click(
      form.getByRole("button", { name: "Expand Contact details" }),
    );
    await userEvent.click(
      form.getByRole("button", { name: "Add contact detail" }),
    );
    await userEvent.type(
      form.getByRole("textbox", { name: "Detail label (optional)" }),
      "Signal",
    );
    await userEvent.click(
      form.getByRole("button", { name: "Custom field", exact: true }),
    );
    // Amara already has a custom field; type into the one just added.
    await userEvent.type(
      form.getAllByRole("textbox", { name: "Custom field" }).at(-1)!,
      "amara.42",
    );
    await openSection(form, "Addresses");
    await userEvent.click(form.getByRole("button", { name: "Add address" }));
    await userEvent.type(
      form
        .getAllByRole("textbox", { name: "Street address", exact: true })
        .at(-1)!,
      "22 Studio Lane",
    );
    await openSection(form, "Significant dates");
    await userEvent.click(
      form.getByRole("button", { name: "Add significant date" }),
    );
    await userEvent.type(
      form.getAllByRole("textbox", { name: "Date label" }).at(-1)!,
      "First meeting",
    );
    await userEvent.click(
      form.getAllByRole("button", { name: /^Date:/ }).at(-1)!,
    );
    const portal = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await portal.findByRole("button", { name: "Today", exact: true }),
    );
    await openSection(form, "Related people");
    await userEvent.click(
      form.getByRole("button", { name: "Add related person" }),
    );
    const picker = within(
      await portal.findByRole("dialog", { name: "Choose a contact" }),
    );
    await expect(
      picker.queryByRole("option", { name: /Amara Okafor/ }),
    ).toBeNull();
    await userEvent.type(picker.getByRole("combobox"), "Maya");
    await userEvent.click(picker.getByRole("option", { name: /Maya Patel/ }));
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    for (const value of [
      "#studio/research",
      "amara.42",
      "22 Studio Lane",
      "First meeting",
    ]) {
      await expect(c.getByText(value, { exact: true })).toBeVisible();
    }
    await expect(
      c.getByRole("button", { name: "Maya Patel", exact: true }),
    ).toBeVisible();
  },
};

export const EmptyOptionalSections: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "New contact" }));
    const form = inlineForm(canvasElement, "New contact");
    const gaps: number[] = [];
    let lastButton: DOMRect | undefined;
    for (const [title, action] of [
      ["Contact details", "Add contact detail"],
      ["Addresses", "Add address"],
      ["Organisations", "Add organisation"],
      ["Birthdays", "Add birthday"],
      ["Significant dates", "Add significant date"],
      ["Related people", "Add related person"],
    ]) {
      const heading = form.getByText(title, { exact: true });
      const section = heading.closest("section")!;
      // Empty sections start collapsed with a muted heading.
      await expect(
        within(section).queryByRole("button", { name: action }),
      ).toBeNull();
      await expect(getComputedStyle(heading).color).not.toBe(
        getComputedStyle(form.getByRole("textbox", { name: "Name" })).color,
      );
      await userEvent.click(
        within(section).getByRole("button", { name: "Expand " + title }),
      );
      const button = within(section).getByRole("button", { name: action });
      const rect = button.getBoundingClientRect();
      await expect(getComputedStyle(button).borderTopStyle).toBe("none");
      await expect(rect.width).toBeLessThan(
        section.getBoundingClientRect().width,
      );
      await expect(
        Math.abs(rect.right - section.getBoundingClientRect().right),
      ).toBeLessThan(1);
      await userEvent.click(
        within(section).getByRole("button", { name: "Collapse " + title }),
      );
      await expect(
        within(section).queryByRole("button", { name: action }),
      ).toBeNull();
      await userEvent.click(
        within(section).getByRole("button", { name: "Expand " + title }),
      );
      if (lastButton)
        gaps.push(heading.getBoundingClientRect().top - lastButton.bottom);
      lastButton = rect;
    }
    await expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1);
    await userEvent.click(form.getByRole("button", { name: "Add address" }));
    await expect(
      form.getByRole("textbox", { name: "Street address", exact: true }),
    ).toBeVisible();
    await userEvent.click(form.getByRole("button", { name: "Delete section" }));
    await expect(
      form.queryByRole("textbox", { name: "Street address", exact: true }),
    ).toBeNull();
    await expect(
      form.getByRole("button", { name: "Add address" }),
    ).toBeVisible();
  },
};

export const GoogleContact: Story = {
  args: { initialPath: "contacts/clara-huang.md" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const profile = () => canvasElement.querySelector<HTMLElement>(".profile")!;
    await expect(
      within(profile()).getByRole("heading", { name: "Clara Huang" }),
    ).toBeVisible();
    await expect(
      within(profile()).getByText(/Product engineer · Accessibility/),
    ).toBeVisible();
    await expect(
      within(profile()).getByText(/February 29|29 February/),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Edit contact details" }),
    );
    const form = inlineForm(canvasElement, "Edit contact");
    await userEvent.click(
      form.getByRole("button", { name: "Expand name details" }),
    );
    await userEvent.type(form.getByLabelText("Middle name"), "Jane");
    await userEvent.click(
      form.getByRole("button", { name: /^Choose contact avatar/ }),
    );
    const page = within(canvasElement.ownerDocument.body);
    const upload = await page.findByLabelText("Upload avatar image");
    const photo = document.createElement("canvas");
    photo.width = photo.height = 64;
    const ctx = photo.getContext("2d")!;
    ctx.fillStyle = "#355e56";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "26px sans-serif";
    ctx.fillText("CH", 32, 42);
    const png = await new Promise<Blob>((resolve) =>
      photo.toBlob((blob) => resolve(blob!), "image/png"),
    );
    const files = new DataTransfer();
    files.items.add(new File([png], "clara.png", { type: "image/png" }));
    upload.closest("label")!.dispatchEvent(
      new DragEvent("drop", {
        dataTransfer: files,
        bubbles: true,
        cancelable: true,
      }),
    );
    await waitFor(() =>
      expect(page.getByRole("button", { name: "Remove avatar" })).toBeEnabled(),
    );
    await userEvent.click(
      page.getByRole("button", { name: "Done", exact: true }),
    );
    await userEvent.click(form.getByRole("button", { name: "Save" }));
    await expect(
      within(profile()).getByRole("heading", { name: "Clara Jane Huang" }),
    ).toBeVisible();
    const url = profile().querySelector("img")?.getAttribute("src");
    await expect(url).toMatch(/^data:image\/png;base64,/);
    await expect(
      canvas
        .getByRole("button", { name: /^Open Clara Jane Huang/ })
        .querySelector("img"),
    ).toHaveAttribute("src", url);
    await userEvent.click(
      canvas.getByRole("button", { name: "Edit contact details" }),
    );
    const edit = inlineForm(canvasElement, "Edit contact");
    await userEvent.click(
      edit.getByRole("button", { name: /^Choose contact avatar/ }),
    );
    await userEvent.click(
      await page.findByRole("button", { name: "Remove avatar" }),
    );
    await userEvent.click(
      page.getByRole("button", { name: "Done", exact: true }),
    );
    await userEvent.click(
      edit.getByRole("button", { name: "Cancel", exact: true }),
    );
    await expect(profile().querySelector("img")).toHaveAttribute("src", url);
  },
};
