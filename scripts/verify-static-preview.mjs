import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://127.0.0.1:7047";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 760 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
try {
  await p.goto(
    base +
      "/iframe.html?id=plugins-contacts-app-shell--directory&viewMode=story",
  );
  await p
    .getByRole("heading", { name: "All contacts" })
    .waitFor({ timeout: 60000 });
  const queueItem = p.getByRole("button", { name: /Roadmap feedback/ });
  await queueItem.hover();
  assert.ok(
    await queueItem.evaluate(
      (el) => parseFloat(getComputedStyle(el).borderRadius) > 0,
    ),
  );
  const nextItem = p.getByRole("button", { name: /Prototype link/ });
  assert.ok(
    await nextItem.evaluate((el) => {
      const row = el.closest("li");
      const previous = row.previousElementSibling.querySelector("button");
      const divider = row.getBoundingClientRect().top;
      return (
        previous.getBoundingClientRect().bottom < divider &&
        divider + 1 < el.getBoundingClientRect().top
      );
    }),
  );
  const profileTitle = p.locator(
    '[data-column-id="profile"] [data-ui-part="column-title"]',
  );
  const nav = p.getByRole("complementary", { name: "Contact navigation" });
  await nav.getByRole("button", { name: /^Work/ }).click();
  await p.getByRole("heading", { name: "Work" }).waitFor();
  await nav.getByRole("button", { name: /^All contacts/ }).click();
  const scroll = p.locator(
    '.directory-scroll [data-ui-part="scroll-area-viewport"]',
  );
  await scroll.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const y = await scroll.evaluate((el) => el.scrollTop);
  assert.ok(y > 0);
  const column = p.locator(
    '[data-ui-part="column"][data-column-id="directory"]',
  );
  const thumb = column.locator('[data-ui-part="scroll-area-thumb"]');
  const [columnBounds, thumbBounds] = await Promise.all([
    column.boundingBox(),
    thumb.boundingBox(),
  ]);
  assert.ok(columnBounds && thumbBounds);
  const scrollbarInset =
    columnBounds.x + columnBounds.width - (thumbBounds.x + thumbBounds.width);
  assert.ok(
    scrollbarInset >= 0 && scrollbarInset <= 3,
    `Scrollbar inset: ${scrollbarInset}px`,
  );
  await p.getByRole("button", { name: /^Open Theo Ellis/ }).click();
  assert.equal(await profileTitle.innerText(), "Theo Ellis");
  await p.getByRole("button", { name: "Close profile" }).click();
  // Column Canvas applies the widened directory on the next animation frame,
  // so the first frame after closing can still show the narrow layout's
  // anchored offset. Wait for the restored layout, then require the exact
  // original position.
  await scroll.evaluate(
    (el, expected) =>
      new Promise((resolve) => {
        const deadline = performance.now() + 5000;
        const check = () =>
          el.scrollTop === expected || performance.now() > deadline
            ? resolve()
            : requestAnimationFrame(check);
        check();
      }),
    y,
  );
  assert.equal(await scroll.evaluate((el) => el.scrollTop), y);
  await p.reload();
  await p.getByRole("button", { name: /^Open Amara/ }).click();
  const profileInset = await p
    .locator('[data-ui-part="column"][data-column-id="profile"]')
    .evaluate((column) => {
      const thumb = column.querySelector(
        '[data-ui-part="scroll-area-scrollbar"][data-orientation="vertical"] [data-ui-part="scroll-area-thumb"]',
      );
      return (
        column.getBoundingClientRect().right -
        thumb.getBoundingClientRect().right
      );
    });
  assert.ok(
    profileInset >= 0 && profileInset <= 3,
    `Profile scrollbar inset: ${profileInset}px`,
  );
  for (const [label, href] of [
    ["amara.okafor@example.org", "mailto:amara.okafor@example.org"],
    ["+44 1632 960010", "tel:+441632960010"],
  ]) {
    const link = p.getByRole("link", { name: label, exact: true });
    assert.equal(await link.count(), 1, label);
    assert.equal(await link.getAttribute("href"), href);
    const textStyle = (el) => {
      const style = getComputedStyle(el);
      return [
        style.color,
        style.font,
        style.textDecorationLine,
        style.backgroundColor,
      ];
    };
    const original = await link.locator("..").evaluate(textStyle);
    assert.equal(original[2], "none");
    assert.deepEqual(await link.evaluate(textStyle), original);
    await link.hover();
    assert.deepEqual(await link.evaluate(textStyle), original);
  }
  // Markdown editing lives behind the contact details form.
  const openMarkdownEditor = async () => {
    await p.getByRole("button", { name: "Edit contact details" }).click();
    await p.getByRole("button", { name: "Edit Markdown" }).click();
  };
  await openMarkdownEditor();
  const raw = p.getByRole("region", { name: "Contact Markdown editor" }),
    editor = raw.getByRole("textbox");
  await p.getByRole("button", { name: "Use Markdown source" }).click();
  await editor.fill("---\nname: Invalid\ngroups: nope\n---\nTest");
  await p.getByRole("button", { name: "Save Markdown and preview" }).click();
  await raw.getByRole("alert").waitFor();
  await p.getByRole("button", { name: "Discard Markdown changes" }).click();
  await p.getByRole("heading", { name: "Amara Okafor" }).waitFor();
  await openMarkdownEditor();
  await p.getByRole("button", { name: "Use Markdown source" }).click();
  await editor.fill(
    "---\nname: Rowan Lee\ngroups: [Studio]\n---\n**New notes**",
  );
  await p.getByRole("button", { name: "Save Markdown and preview" }).click();
  await p.getByRole("heading", { name: "Rowan Lee" }).waitFor();
  assert.equal(await profileTitle.innerText(), "Rowan Lee");
  await p.locator(".notes strong", { hasText: "New notes" }).waitFor();
  await p.reload();
  await p.getByRole("button", { name: /^Open Amara/ }).click();
  assert.equal(await p.getByRole("heading", { name: "Rowan Lee" }).count(), 0);
  await p.getByRole("button", { name: "Collapse navigation sidebar" }).click();
  await nav.getByRole("button", { name: "Groups", exact: true }).click();
  await p.getByRole("combobox", { name: "Search groups" }).waitFor();
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "Open activity sidebar" }).click();
  await p.getByRole("button", { name: "Log contact" }).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Edit contact details" }).waitFor();
  await p.getByRole("button", { name: "Open activity sidebar" }).click();
  await p
    .getByRole("complementary", { name: "Activity sidebar" })
    .getByRole("button", { name: "Add follow-up", exact: true })
    .click();
  const follow = p.getByRole("form", { name: "Add follow-up" });
  const due = follow.getByRole("button", { name: /^Due date:/ });
  const calendar = p.getByLabel("Choose date");
  await due.click();
  await calendar.getByRole("button", { name: "Today" }).click();
  await due.click();
  await calendar
    .locator('[data-calendar-day][data-value="2026-12-09"]')
    .click();
  await follow.getByLabel("Topic").fill("Mobile follow-up");
  await follow.getByRole("button", { name: "Save" }).click();
  const mobileReply = p
    .locator(".reply")
    .filter({ hasText: "Mobile follow-up" });
  await mobileReply.getByText("Due in 4 days").waitFor();
  await mobileReply
    .getByRole("button", { name: "Resolve Mobile follow-up" })
    .waitFor();
  await p.getByRole("button", { name: "Edit contact details" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    `Verified scrollbar insets (directory ${scrollbarInset}px, profile ${profileInset}px), rounded follow-ups, contact links, titles, group selection, scroll restoration, invalid raw draft, cancel, save, reload reset, compact picker and mobile activity.`,
  );
} finally {
  console.log("page errors", errors);
  await b.close();
}
