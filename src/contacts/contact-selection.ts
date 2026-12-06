/**
 * Directory multi-select and drag, modelled on lapis-plugin-tasks: a click
 * selects one contact, Cmd/Ctrl-click toggles one, Shift-click selects a
 * range, and dragging carries the selection onto a sidebar target.
 */
export type SelectionMode = "replace" | "toggle" | "range";

export function selectionMode(
  event: Pick<MouseEvent, "shiftKey" | "metaKey" | "ctrlKey">,
): SelectionMode {
  if (event.shiftKey) return "range";
  return event.metaKey || event.ctrlKey ? "toggle" : "replace";
}

/** The next selection, kept in visible order; ids not shown are dropped. */
export function resolveSelection(
  visible: string[],
  selected: string[],
  anchor: string | null,
  target: string,
  mode: SelectionMode,
): { ids: string[]; anchor: string | null } {
  const shown = new Set(visible);
  const current = new Set(selected.filter((id) => shown.has(id)));
  const ordered = () => visible.filter((id) => current.has(id));
  const validAnchor =
    anchor && shown.has(anchor) ? anchor : (ordered()[0] ?? null);
  if (!shown.has(target)) return { ids: ordered(), anchor: validAnchor };
  if (mode === "replace") return { ids: [target], anchor: target };
  if (mode === "toggle") {
    if (current.has(target)) current.delete(target);
    else current.add(target);
    const ids = ordered();
    return {
      ids,
      anchor:
        validAnchor && current.has(validAnchor)
          ? validAnchor
          : (ids[0] ?? null),
    };
  }
  const from = visible.indexOf(validAnchor ?? target);
  const to = visible.indexOf(target);
  return {
    ids: visible.slice(Math.min(from, to), Math.max(from, to) + 1),
    anchor: validAnchor ?? target,
  };
}

/** A sidebar entry that accepts dropped contacts. */
export type DropTarget =
  { kind: "favourites" } | { kind: "group"; group: string };

export function dropTargetId(target: DropTarget) {
  return target.kind === "favourites" ? "favourites" : `group/${target.group}`;
}

export function parseDropTarget(id: string | undefined): DropTarget | null {
  if (id === "favourites") return { kind: "favourites" };
  if (id?.startsWith("group/") && id.length > 6)
    return { kind: "group", group: id.slice(6) };
  return null;
}

/** Distance in pixels a press must travel before it becomes a drag. */
export const DRAG_THRESHOLD = 5;
