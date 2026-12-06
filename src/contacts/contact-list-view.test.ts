import { describe, expect, it } from "vitest";
import type {
  FilterValue,
  StructuredFilterState,
} from "@lapismd/design-core/shadcn/filter-builder";
import { blankProfile, MemoryContacts } from "./model";
import {
  groupTone,
  groupToneMap,
  matchesFilter,
  sortContacts,
} from "./contact-list-view";

const today = "2026-12-05";
function people() {
  const store = new MemoryContacts({}, today);
  const add = (name: string, extra: object) =>
    store.save({ ...blankProfile(), name, ...extra });
  add("Ada", {
    groups: ["Work"],
    favourite: true,
    interactions: [{ date: "2026-12-01", channel: "Email", note: "" }],
    followUps: [
      {
        id: "a",
        topic: "Late",
        direction: "mine",
        opened: "2026-11-01",
        due: "2026-12-01",
      },
    ],
  });
  add("Bo", {
    groups: ["Friends", "Work"],
    interactions: [{ date: "2026-12-04", channel: "Call", note: "" }],
    followUps: [
      {
        id: "b",
        topic: "Soon",
        direction: "theirs",
        opened: "2026-12-01",
        due: "2026-12-09",
      },
    ],
  });
  add("Cy", {});
  return store.list();
}
const where = (
  match: "all" | "any" | "none",
  ...conditions: [field: string, operator: string, value: FilterValue][]
): StructuredFilterState => ({
  types: {},
  root: {
    id: "root",
    kind: "group",
    match,
    children: conditions.map(([field, operator, value], i) => ({
      id: `c${i}`,
      kind: "condition",
      field,
      operator,
      value,
    })),
  },
});
const names = (state: StructuredFilterState) =>
  people()
    .filter((c) => matchesFilter(c, state, today))
    .map((c) => c.name);

describe("directory filters", () => {
  it("matches overdue, groups, favourites, counts and dates", () => {
    expect(names(where("all"))).toEqual(["Ada", "Bo", "Cy"]);
    expect(names(where("all", ["overdue", "eq", true]))).toEqual(["Ada"]);
    expect(names(where("all", ["group", "includes", "Work"]))).toEqual([
      "Ada",
      "Bo",
    ]);
    expect(names(where("all", ["group", "empty", ""]))).toEqual(["Cy"]);
    expect(names(where("all", ["favourite", "neq", true]))).toEqual([
      "Bo",
      "Cy",
    ]);
    expect(names(where("all", ["pending", "gte", 1]))).toEqual(["Ada", "Bo"]);
    expect(names(where("all", ["lastContact", "gt", "2026-12-02"]))).toEqual([
      "Bo",
    ]);
    expect(names(where("all", ["name", "contains", "a"]))).toEqual(["Ada"]);
    expect(
      names(where("any", ["name", "eq", "cy"], ["overdue", "eq", true])),
    ).toEqual(["Ada", "Cy"]);
    expect(names(where("none", ["group", "includes", "Friends"]))).toEqual([
      "Ada",
      "Cy",
    ]);
  });
  it("sorts by last contact and next due, missing values last", () => {
    const list = people();
    const order = (
      key: Parameters<typeof sortContacts>[1],
      dir: "asc" | "desc",
    ) => sortContacts(list, key, dir, today).map((c) => c.name);
    expect(order("lastContact", "desc")).toEqual(["Bo", "Ada", "Cy"]);
    expect(order("lastContact", "asc")).toEqual(["Ada", "Bo", "Cy"]);
    expect(order("nextDue", "asc")).toEqual(["Ada", "Bo", "Cy"]);
    expect(order("name", "desc")).toEqual(["Cy", "Bo", "Ada"]);
  });
  it("gives each group a stable theme tone", () => {
    expect(groupTone("Work")).toBe(groupTone(" work "));
    expect(["accent", "success", "warning", "neutral"]).toContain(
      groupTone("Book club"),
    );
  });
  it("keeps the first four groups on different tones", () => {
    const groups = ["Family", "Friends", "Work", "Book club"];
    const tones = groupToneMap(groups);
    expect(new Set(tones.values()).size).toBe(4);
    expect(tones.get("Friends")).not.toBe(tones.get("Work"));
    expect(groupToneMap([...groups].reverse())).toEqual(tones);
  });
});
