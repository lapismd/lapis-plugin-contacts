import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import GoogleConflictReview from "../contacts/GoogleConflictReview.svelte";
import type { GoogleConflict } from "../lib/google/conflict-queue";

const phones = (value: string) =>
  "phoneNumbers:\n  - type: mobile\n    value: " + value + "\n";
const fixed = "names:\n  - givenName: Clara\n    familyName: Huang\n";
const conflict = (
  path: string,
  local: string,
  google: string,
): GoogleConflict => ({
  path,
  person: "people/c102938",
  account: "clara@example.org",
  left: fixed + phones(local),
  base: fixed + phones("+44 1632 960012"),
  right: fixed + phones(google),
  remote: { resourceName: "people/c102938" },
});

const meta = {
  title: "Plugins/Contacts/Google Conflicts",
  component: GoogleConflictReview,
  tags: ["visual-pending", "test"],
  parameters: {
    layout: "fullscreen",
    // CodeMirror owns its gutter and scroll regions.
    a11y: {
      test: "error",
      config: {
        rules: [
          { id: "nested-interactive", enabled: false },
          { id: "aria-hidden-focus", enabled: false },
          { id: "scrollable-region-focusable", enabled: false },
        ],
      },
    },
  },
  args: {
    conflicts: [
      conflict("contacts/clara-huang.md", "+44 1632 960111", "+44 1632 960222"),
      conflict(
        "contacts/amara-okafor.md",
        "+44 20 7946 0001",
        "+44 20 7946 0002",
      ),
    ],
    onResolve: fn(),
    onDismiss: fn(),
  },
} satisfies Meta<typeof GoogleConflictReview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Review: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("heading", { name: "Google sync conflicts" }),
    ).toBeVisible();
    await expect(canvas.getByText("2 contacts to review")).toBeVisible();
    await expect(canvas.getByText("Local")).toBeVisible();
    await expect(canvas.getByText("Google")).toBeVisible();
    const save = canvas.getByRole("button", { name: "Save resolution" });
    // The centre pane starts from the last import, so the conflict is open.
    await waitFor(() => expect(save).toBeDisabled());
    await userEvent.click(canvas.getByRole("button", { name: "Use Google" }));
    await waitFor(() => expect(save).toBeEnabled(), { timeout: 10_000 });
    await userEvent.click(save);
    await waitFor(() => expect(args.onResolve).toHaveBeenCalledTimes(1));
    const [path, text] = (args.onResolve as ReturnType<typeof fn>).mock
      .calls[0];
    await expect(path).toBe("contacts/clara-huang.md");
    await expect(text).toContain("+44 1632 960222");
    await expect(text).not.toContain("960111");
  },
};

export const UseLocalAndSwitch: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = await within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "amara-okafor" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Use local" }));
    const save = canvas.getByRole("button", { name: "Save resolution" });
    await waitFor(() => expect(save).toBeEnabled(), { timeout: 10_000 });
    await userEvent.click(save);
    await waitFor(() => expect(args.onResolve).toHaveBeenCalled());
    const [path, text] = (args.onResolve as ReturnType<typeof fn>).mock
      .calls[0];
    await expect(path).toBe("contacts/amara-okafor.md");
    await expect(text).toContain("+44 20 7946 0001");
    await userEvent.click(canvas.getByRole("button", { name: "Review later" }));
    await expect(args.onDismiss).toHaveBeenCalledWith(
      "contacts/amara-okafor.md",
    );
  },
};

export const Empty: Story = {
  args: { conflicts: [] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(/Nothing to review/),
    ).toBeVisible();
  },
};
