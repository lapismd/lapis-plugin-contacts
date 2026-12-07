import { describe, expect, it } from "vitest";
import { attentionOf } from "./google-sync";
import { attentionText, googleStatusText } from "./google-status";

describe("google status", () => {
  it("keeps only ambiguous and deleted outcomes for a person to decide", () => {
    const items = attentionOf([
      { kind: "created", person: "people/1", path: "a.md" },
      { kind: "ambiguous", person: "people/2", paths: ["b.md", "c.md"] },
      { kind: "deleted", person: "people/3", path: "d.md" },
    ]);
    expect(items).toEqual([
      { kind: "ambiguous", person: "people/2", paths: ["b.md", "c.md"] },
      { kind: "deleted", person: "people/3", paths: ["d.md"] },
    ]);
    expect(attentionText([])).toBe("");
    expect(attentionText(items).split("\n")).toHaveLength(2);
  });

  it("describes importing, import-only and not-yet-imported links", () => {
    const base = {
      available: true,
      link: {
        connectionId: "c",
        account: "a@x.test",
        state: { snapshots: {} },
      },
      busy: false,
      summary: undefined,
      conflicts: 0,
      syncedAt: undefined,
    };
    expect(googleStatusText(base)).toBe(
      "a@x.test (import only). not imported yet.",
    );
    expect(googleStatusText({ ...base, busy: true })).toContain("Importing");
  });
});
