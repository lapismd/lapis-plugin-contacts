import { MemoryContacts } from "../contacts/model";
const fixtures = import.meta.glob<string>("./vault/**/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});
export const REVIEW_DATE = "2026-12-05";
export function previewStore() {
  return new MemoryContacts(
    Object.fromEntries(
      Object.entries(fixtures).map(([key, value]) => [
        key.slice("./vault/".length),
        value,
      ]),
    ),
    REVIEW_DATE,
  );
}
