import { randomUUID } from "node:crypto";

export interface UserProjectGroup {
  id: string;
  name: string;
}

export function parseUserProjectGroups(value: unknown): UserProjectGroup[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const groups: UserProjectGroup[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = item as { id?: unknown; name?: unknown };
    if (typeof record.id !== "string" || !record.id.trim()) {
      continue;
    }
    if (typeof record.name !== "string" || !record.name.trim()) {
      continue;
    }
    groups.push({ id: record.id.trim(), name: record.name.trim() });
  }
  return groups;
}

export function parseGroupAssignments(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [path, groupId] of Object.entries(value)) {
    if (
      typeof path === "string" &&
      typeof groupId === "string" &&
      groupId.trim()
    ) {
      result[path] = groupId.trim();
    }
  }
  return result;
}

export function canDeleteUserProjectGroup(
  groupId: string,
  assignments: Record<string, string>,
): boolean {
  return !Object.values(assignments).some((id) => id === groupId);
}

export function newUserProjectGroup(name: string): UserProjectGroup {
  return { id: randomUUID(), name: name.trim() };
}

export type SidebarSection =
  | { kind: "favourites" }
  | { kind: "group"; group: UserProjectGroup };

/** How the sidebar root is split before loading project metadata. */
export function planSidebarSections(
  groups: readonly UserProjectGroup[],
  orderedPaths: readonly string[],
  favourites: ReadonlySet<string>,
  assignments: Readonly<Record<string, string>>,
): {
  sections: SidebarSection[];
  pathsInFavourites: string[];
  pathsInGroup: (groupId: string) => string[];
  ungroupedPaths: string[];
} {
  const pathsInFavourites = orderedPaths.filter((path) => favourites.has(path));
  const sections: SidebarSection[] = [];
  if (pathsInFavourites.length > 0) {
    sections.push({ kind: "favourites" });
  }
  for (const group of groups) {
    sections.push({ kind: "group", group });
  }
  const pathsInGroup = (groupId: string) =>
    orderedPaths.filter(
      (path) => !favourites.has(path) && assignments[path] === groupId,
    );
  const ungroupedPaths = orderedPaths.filter(
    (path) => !favourites.has(path) && !assignments[path],
  );
  return {
    sections,
    pathsInFavourites,
    pathsInGroup,
    ungroupedPaths,
  };
}
