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
  const nav = p.getByRole("complementary", { name: "Contact navigation" });
  await nav.getByRole("button", { name: /^Groups/ }).click();
  await p.getByRole("combobox", { name: "Search groups" }).fill("work");
  await p.getByRole("option", { name: "Work" }).click();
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
  await p.getByRole("button", { name: "Close profile" }).click();
  assert.equal(await scroll.evaluate((el) => el.scrollTop), y);
  await p.reload();
  await p.getByRole("button", { name: /^Open Amara/ }).click();
  await p.getByRole("button", { name: "Edit Markdown" }).click();
  const raw = p.getByRole("region", { name: "Raw contact Markdown" }),
    editor = raw.getByRole("textbox");
  await editor.fill("---\nname: Invalid\ngroups: nope\n---\nTest");
  await p.getByRole("button", { name: "Save Markdown and preview" }).click();
  await raw.getByRole("alert").waitFor();
  await p.getByRole("button", { name: "Discard Markdown changes" }).click();
  await p.getByRole("heading", { name: "Amara Okafor" }).waitFor();
  await p.getByRole("button", { name: "Edit Markdown" }).click();
  await editor.fill(
    "---\nname: Rowan Lee\ngroups: [Studio]\n---\n**New notes**",
  );
  await p.getByRole("button", { name: "Save Markdown and preview" }).click();
  await p.getByRole("heading", { name: "Rowan Lee" }).waitFor();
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
  await p.getByRole("button", { name: "Edit Markdown" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    `Verified directory scrollbar inset (${scrollbarInset}px), group selection, scroll restoration, invalid raw draft, cancel, save, reload reset, compact picker and mobile activity.`,
  );
} finally {
  console.log("page errors", errors);
  await b.close();
}
