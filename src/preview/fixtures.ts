import { MemoryContacts } from "../contacts/model";
const fixtures = import.meta.glob<string>("./vault/**/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});
export const REVIEW_DATE = "2026-12-05";
/** The fictional review vault, keyed by vault path. */
export function previewFiles(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(fixtures).map(([key, value]) => [
      key.slice("./vault/".length),
      value,
    ]),
  );
}
export function previewStore() {
  return new MemoryContacts(previewFiles(), REVIEW_DATE);
}
