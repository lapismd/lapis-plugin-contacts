import type { GoogleLink } from "../contacts-settings";
import type { SyncAttention, SyncSummary } from "./google-sync";

const plural = (count: number, one: string, many = one + "s") =>
  `${count} ${count === 1 ? one : many}`;

/** One line for the Contacts settings: what is linked and what the last import did. */
export function googleStatusText(state: {
  available: boolean;
  link: GoogleLink | undefined;
  busy: boolean;
  summary: SyncSummary | undefined;
  conflicts: number;
  syncedAt: number | undefined;
  now?: number;
}): string {
  if (!state.available)
    return "This app does not provide Google sign-in for plugins.";
  if (!state.link) return "No Google account is linked.";
  const access = state.link.write ? "can edit Google contacts" : "import only";
  const head = `${state.link.account} (${access})`;
  if (state.busy) return `${head}. Importing…`;
  const parts: string[] = [];
  if (state.summary) {
    const s = state.summary;
    parts.push(
      `last import: ${s.created} new, ${s.merged} updated` +
        (state.link.write ? `, ${s.pushed} sent` : ""),
    );
  } else parts.push("not imported yet");
  if (state.conflicts)
    parts.push(plural(state.conflicts, "conflict") + " to review");
  return `${head}. ${parts.join("; ")}.`;
}

/** Contacts the import skipped because a person must choose; empty when none. */
export function attentionText(items: readonly SyncAttention[]): string {
  return items
    .map((item) =>
      item.kind === "ambiguous"
        ? `${item.person} matches ${plural(item.paths.length, "contact")} (${item.paths.join(", ")}); merge or delete duplicates, then import again.`
        : `${item.person} was deleted in Google; ${item.paths.join(", ")} is kept here.`,
    )
    .join("\n");
}
