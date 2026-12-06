import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import ContactsShellDemo from "./shell/ContactsShellDemo.svelte";

// Fixed subjects for the registry listing. `registry.json` names these story
// IDs, and `pnpm registry:media:capture` renders each in light and dark mode at
// 1200 × 800 to build the banner, overview and gallery images. Keep the data
// fictional and the clock fixed so the committed images stay reproducible.
const meta = {
  title: "Plugins/Contacts/Registry Screenshots",
  component: ContactsShellDemo,
  tags: ["registry-media", "visual-pending", "test"],
  parameters: {
    layout: "fullscreen",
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

const open = async (canvas: ReturnType<typeof within>, name: string) => {
  await userEvent.click(
    canvas.getByRole("button", { name: new RegExp(`^Open ${name}`) }),
  );
  return canvas.findByRole("heading", { name });
};

export const DirectoryAndProfile: Story = {
  name: "Directory and profile",
  args: { options: { sidebars: true } },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await open(canvas, "Amara Okafor");
    await expect(canvas.getAllByText("3 days overdue").length).toBeGreaterThan(
      0,
    );
  },
};

export const PendingReplies: Story = {
  name: "Pending replies",
  args: { options: { sidebars: false } },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await open(canvas, "Amara Okafor");
  },
};

export const EditContact: Story = {
  name: "Edit contact",
  args: { options: { sidebars: false } },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await open(canvas, "Amara Okafor");
    await userEvent.click(
      canvas.getByRole("button", { name: "Edit contact details" }),
    );
    await expect(
      await canvas.findByRole("button", { name: "Save" }),
    ).toBeVisible();
  },
};
