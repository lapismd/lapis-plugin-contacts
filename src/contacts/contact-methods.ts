export const methodKinds = ["emails", "phones", "urls"] as const;
export type MethodKind = (typeof methodKinds)[number];
export type ContactMethod = { label: string; value: string };
export type ContactMethods = Record<MethodKind, ContactMethod[]>;
export const methodInfo = {
  emails: { name: "Email", type: "email", legacy: "email" },
  phones: {
    name: "Phone",
    type: "tel",
    legacy: "phone",
  },
  urls: { name: "URL", type: "url", legacy: undefined },
} as const;

export function readMethods(
  kind: MethodKind,
  input: unknown,
  legacy?: unknown,
): ContactMethod[] {
  if (input !== undefined && !Array.isArray(input))
    throw Error(kind + " must be a list.");
  const entries: ContactMethod[] = (input ?? []).map((entry: unknown) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      !("value" in entry) ||
      typeof entry.value !== "string" ||
      !entry.value.trim()
    ) {
      throw Error("Each " + methodInfo[kind].name + " entry needs a value.");
    }
    const label = "label" in entry ? entry.label : "";
    if (typeof label !== "string")
      throw Error("Contact method labels must be text.");
    const value = entry.value.trim();
    if (
      kind === "urls" &&
      (!/^https?:\/\//i.test(value) || !URL.canParse(value))
    ) {
      throw Error("Enter a website URL beginning with https:// or http://.");
    }
    return { ...entry, label: label.trim(), value };
  });
  if (legacy !== undefined && typeof legacy !== "string")
    throw Error(methodInfo[kind].name + " must be text.");
  if (
    legacy?.trim() &&
    !entries.some((entry) => entry.value === legacy.trim())
  ) {
    entries.unshift({ label: "", value: legacy.trim() });
  }
  return entries;
}

export function methodHref(kind: MethodKind, value: string) {
  if (kind === "emails")
    return "mailto:" + encodeURIComponent(value).replaceAll("%40", "@");
  if (kind === "phones")
    return "tel:" + value.replace(/[\s().-]/g, "").replaceAll("#", "%23");
  return value;
}
